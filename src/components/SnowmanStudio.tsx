"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  Brush, Eraser, Paintbrush, Sticker, Undo2, Trash2, Wand2, X, Save, RotateCw, Loader2, Shield,
} from "lucide-react";
import { STICKERS, STICKER_MAP, stickerUrl, type StickerDef } from "@/lib/stickers";
import { api, ApiError, loadPin, savePin } from "@/lib/client";
import type { Identity } from "@/lib/types";

const W = 300;
const H = 360;
const PAINT_COLORS = [
  { c: "#1d1d24", label: "ถ่าน" },
  { c: "#f08a24", label: "แครอท" },
  { c: "#d62f43", label: "แดง" },
  { c: "#7a4a26", label: "น้ำตาล" },
  { c: "#2f86d6", label: "ฟ้า" },
];

type Tool = "snow" | "eraser" | "paint" | "sticker";
interface Placed {
  uid: number;
  type: string;
  x: number;
  y: number;
  scale: number;
  rot: number; // radian
}
interface Snapshot {
  snow: ImageData;
  paint: ImageData;
  stickers: Placed[];
}

/** ก้อนหิมะ 1 จุด: เงาฟ้าอ่อนด้านล่าง + ไฮไลต์ขาวด้านบน */
function stampSnow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.fillStyle = "rgba(150,190,225,0.55)";
  ctx.beginPath();
  ctx.arc(x, y + r * 0.14, r, 0, Math.PI * 2);
  ctx.fill();
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.08, x, y, r);
  g.addColorStop(0, "#ffffff");
  g.addColorStop(0.55, "#f5faff");
  g.addColorStop(1, "#cfe2f3");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

/** ลูกหิมะก้อนใหญ่สำหรับโครงสำเร็จรูป */
function snowBall(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.fillStyle = "rgba(120,165,210,0.35)";
  ctx.beginPath();
  ctx.ellipse(x, y + r * 0.92, r * 0.85, r * 0.16, 0, 0, Math.PI * 2);
  ctx.fill();
  stampSnow(ctx, x, y, r);
  // เกล็ดหิมะเล็กๆ ให้ดูมีเนื้อ
  ctx.fillStyle = "rgba(190,215,240,0.6)";
  for (let i = 0; i < 14; i++) {
    const a = Math.random() * Math.PI * 2;
    const d = Math.random() * r * 0.8;
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.9 + r * 0.15, 1 + Math.random() * 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

type Preset = { balls: [number, number, number][]; head: [number, number, number] };
const PRESETS: Record<2 | 3, Preset> = {
  2: { balls: [[150, 262, 80], [150, 140, 56]], head: [150, 140, 56] },
  3: { balls: [[150, 286, 66], [150, 188, 50], [150, 112, 38]], head: [150, 112, 38] },
};

let uidSeq = 1;
const imgCache = new Map<string, HTMLImageElement>();
function loadStickerImg(def: StickerDef): Promise<HTMLImageElement> {
  const hit = imgCache.get(def.id);
  if (hit?.complete) return Promise.resolve(hit);
  return new Promise((resolve, reject) => {
    const img = hit ?? new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    if (!hit) {
      img.src = stickerUrl(def);
      imgCache.set(def.id, img);
    }
  });
}

interface Props {
  identity: Identity;
  onClose: () => void;
  onCreated: () => void;
  onIdentityChange: (i: Identity) => void;
}

export default function SnowmanStudio({ identity, onClose, onCreated, onIdentityChange }: Props) {
  const snowRef = useRef<HTMLCanvasElement>(null);
  const paintRef = useRef<HTMLCanvasElement>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const undoStack = useRef<Snapshot[]>([]);
  const drawing = useRef<{ lastX: number; lastY: number } | null>(null);
  const dragging = useRef<
    | { mode: "move"; uid: number; dx: number; dy: number }
    | { mode: "transform"; uid: number; startAngle: number; startDist: number; rot0: number; scale0: number }
    | null
  >(null);

  const [tool, setTool] = useState<Tool>("snow");
  const [snowSize, setSnowSize] = useState(22);
  const [paintSize, setPaintSize] = useState(5);
  const [paintColor, setPaintColor] = useState(PAINT_COLORS[0].c);
  const [stickers, setStickers] = useState<Placed[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [undoCount, setUndoCount] = useState(0);

  const [snowmanName, setSnowmanName] = useState("");
  const [wish, setWish] = useState("");
  const [pin, setPin] = useState("");
  const [name, setName] = useState(identity.name);
  const [dept, setDept] = useState(identity.dept);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setPin(loadPin());
    STICKERS.forEach((s) => void loadStickerImg(s));
  }, []);

  const stickersRef = useRef(stickers);
  stickersRef.current = stickers;

  const ctxOf = (c: HTMLCanvasElement | null) => c?.getContext("2d", { willReadFrequently: true }) ?? null;

  const pushUndo = useCallback(() => {
    const s = ctxOf(snowRef.current);
    const p = ctxOf(paintRef.current);
    if (!s || !p) return;
    undoStack.current.push({
      snow: s.getImageData(0, 0, W, H),
      paint: p.getImageData(0, 0, W, H),
      stickers: stickersRef.current.map((x) => ({ ...x })),
    });
    if (undoStack.current.length > 30) undoStack.current.shift();
    setUndoCount(undoStack.current.length);
  }, []);

  const undo = () => {
    const snap = undoStack.current.pop();
    setUndoCount(undoStack.current.length);
    if (!snap) return;
    ctxOf(snowRef.current)?.putImageData(snap.snow, 0, 0);
    ctxOf(paintRef.current)?.putImageData(snap.paint, 0, 0);
    setStickers(snap.stickers);
    setSelected(null);
  };

  const clearAll = (record = true) => {
    if (record) pushUndo();
    ctxOf(snowRef.current)?.clearRect(0, 0, W, H);
    ctxOf(paintRef.current)?.clearRect(0, 0, W, H);
    setStickers([]);
    setSelected(null);
  };

  const placePreset = (n: 2 | 3, record = true) => {
    if (record) pushUndo();
    const s = ctxOf(snowRef.current);
    if (!s) return;
    PRESETS[n].balls.forEach(([x, y, r]) => snowBall(s, x, y, r));
  };

  // ---------- พิกัดบนกระดาน ----------
  const toBoard = (e: { clientX: number; clientY: number }) => {
    const rect = boardRef.current!.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) * W) / rect.width,
      y: ((e.clientY - rect.top) * H) / rect.height,
    };
  };

  // ---------- วาด ----------
  const strokeTo = (x: number, y: number) => {
    const last = drawing.current;
    if (!last) return;
    if (tool === "snow" || tool === "eraser") {
      const ctxs = tool === "snow" ? [ctxOf(snowRef.current)] : [ctxOf(snowRef.current), ctxOf(paintRef.current)];
      const r = snowSize;
      const dist = Math.hypot(x - last.lastX, y - last.lastY);
      const steps = Math.max(1, Math.ceil(dist / (r * 0.25)));
      for (const ctx of ctxs) {
        if (!ctx) continue;
        ctx.save();
        if (tool === "eraser") ctx.globalCompositeOperation = "destination-out";
        for (let i = 1; i <= steps; i++) {
          const px = last.lastX + ((x - last.lastX) * i) / steps;
          const py = last.lastY + ((y - last.lastY) * i) / steps;
          if (tool === "snow") stampSnow(ctx, px, py, r);
          else {
            ctx.beginPath();
            ctx.arc(px, py, r, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      }
    } else if (tool === "paint") {
      const ctx = ctxOf(paintRef.current);
      if (!ctx) return;
      ctx.strokeStyle = paintColor;
      ctx.lineWidth = paintSize;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(last.lastX, last.lastY);
      ctx.lineTo(x + 0.01, y + 0.01);
      ctx.stroke();
    }
    drawing.current = { lastX: x, lastY: y };
  };

  const onBoardDown = (e: React.PointerEvent) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    if (tool === "sticker") {
      setSelected(null);
      return;
    }
    e.preventDefault();
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    pushUndo();
    const { x, y } = toBoard(e);
    // เริ่มเยื้องนิดเดียว เพื่อให้แตะครั้งเดียวก็เกิดจุด
    drawing.current = { lastX: x - 0.01, lastY: y };
    strokeTo(x, y);
  };
  const onBoardMove = (e: React.PointerEvent) => {
    if (!drawing.current) return;
    const { x, y } = toBoard(e);
    strokeTo(x, y);
  };
  const onBoardUp = () => {
    drawing.current = null;
  };

  // ---------- สติกเกอร์ ----------
  const addSticker = (type: string, x = W / 2, y = H / 2, scale = 1, rot = 0, record = true) => {
    if (record) pushUndo();
    const p: Placed = { uid: uidSeq++, type, x, y, scale, rot };
    setStickers((s) => [...s, p]);
    return p.uid;
  };

  const onStickerDown = (e: React.PointerEvent, p: Placed) => {
    e.stopPropagation();
    e.preventDefault();
    setTool("sticker");
    setSelected(p.uid);
    pushUndo();
    const { x, y } = toBoard(e);
    dragging.current = { mode: "move", uid: p.uid, dx: x - p.x, dy: y - p.y };
  };

  const onHandleDown = (e: React.PointerEvent, p: Placed) => {
    e.stopPropagation();
    e.preventDefault();
    pushUndo();
    const { x, y } = toBoard(e);
    dragging.current = {
      mode: "transform",
      uid: p.uid,
      startAngle: Math.atan2(y - p.y, x - p.x),
      startDist: Math.max(4, Math.hypot(x - p.x, y - p.y)),
      rot0: p.rot,
      scale0: p.scale,
    };
  };

  useEffect(() => {
    const move = (e: PointerEvent) => {
      const d = dragging.current;
      if (!d || !boardRef.current) return;
      const { x, y } = toBoard(e);
      setStickers((list) =>
        list.map((p) => {
          if (p.uid !== d.uid) return p;
          if (d.mode === "move") {
            return { ...p, x: Math.min(W, Math.max(0, x - d.dx)), y: Math.min(H, Math.max(0, y - d.dy)) };
          }
          const ang = Math.atan2(y - p.y, x - p.x);
          const dist = Math.hypot(x - p.x, y - p.y);
          return {
            ...p,
            rot: d.rot0 + (ang - d.startAngle),
            scale: Math.min(3, Math.max(0.3, (d.scale0 * dist) / d.startDist)),
          };
        }),
      );
    };
    const up = () => (dragging.current = null);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
  }, []);

  const updateSelected = (patch: Partial<Placed>) =>
    setStickers((list) => list.map((p) => (p.uid === selected ? { ...p, ...patch } : p)));
  const deleteSelected = () => {
    if (selected == null) return;
    pushUndo();
    setStickers((list) => list.filter((p) => p.uid !== selected));
    setSelected(null);
  };

  // ---------- ให้ซานต้าเสกให้ ----------
  const santaMagic = () => {
    pushUndo();
    clearAll(false);
    const n: 2 | 3 = Math.random() < 0.5 ? 2 : 3;
    placePreset(n, false);
    const [hx, hy, hr] = PRESETS[n].head;
    const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
    const wiggle = () => (Math.random() - 0.5) * 0.35;

    // ปากยิ้มด้วยถ่าน + กระดุม
    const p = ctxOf(paintRef.current);
    if (p) {
      p.fillStyle = "#1d1d24";
      for (let i = -2; i <= 2; i++) {
        p.beginPath();
        p.arc(hx + i * hr * 0.17, hy + hr * 0.42 - Math.abs(i) * hr * 0.05, hr * 0.06, 0, Math.PI * 2);
        p.fill();
      }
      const body = PRESETS[n].balls[n === 3 ? 1 : 0];
      for (let i = 0; i < 3; i++) {
        p.beginPath();
        p.arc(body[0], body[1] - body[2] * 0.45 + i * body[2] * 0.38, body[2] * 0.08, 0, Math.PI * 2);
        p.fill();
      }
    }

    const hat = pick(["santa_hat", "beanie", "antlers", "helmet"]);
    const hatScale = (hr * (hat === "antlers" ? 2.6 : 2.0)) / STICKER_MAP[hat].w;
    // ให้ขอบล่างของหมวกอยู่เหนือดวงตา
    const hatBottom = hy - hr * (hat === "antlers" ? 0.6 : 0.42);
    addSticker(hat, hx + hr * 0.05, hatBottom - (STICKER_MAP[hat].h * hatScale) / 2, hatScale, wiggle() * 0.6, false);
    const eyes = pick(["cartoon_eyes", "sunglasses"]);
    addSticker(eyes, hx, hy - hr * 0.12, (hr * 1.45) / STICKER_MAP[eyes].w, wiggle() * 0.3, false);
    addSticker("carrot_nose", hx + hr * 0.38, hy + hr * 0.14, (hr * 1.1) / 58, wiggle() * 0.4, false);
    addSticker("scarf", hx, hy + hr * 1.02, (hr * 2.3) / 120, wiggle() * 0.3, false);
    const extras = ["coffee_mug", "gift_box", "keyboard", "necktie", "ice_shield"]
      .sort(() => Math.random() - 0.5)
      .slice(0, 1 + Math.floor(Math.random() * 2));
    const body = PRESETS[n].balls[0];
    extras.forEach((ex, i) => {
      if (ex === "necktie") addSticker(ex, hx, hy + hr * 1.2 + (STICKER_MAP.necktie.h * 0.8) / 2, 0.8, 0, false);
      else
        addSticker(
          ex,
          i === 0 ? body[0] - body[2] * 0.95 : body[0] + body[2] * 0.95,
          body[1] - body[2] * 0.1,
          0.85,
          wiggle(),
          false,
        );
    });
    setSelected(null);
    setTool("sticker");
  };

  // ---------- บันทึก ----------
  const hasShield = stickers.some((s) => STICKER_MAP[s.type]?.shield);

  const exportBlob = async (): Promise<Blob> => {
    const out = document.createElement("canvas");
    out.width = W;
    out.height = H;
    const ctx = out.getContext("2d")!;
    ctx.drawImage(snowRef.current!, 0, 0);
    ctx.drawImage(paintRef.current!, 0, 0);
    for (const p of stickers) {
      const def = STICKER_MAP[p.type];
      const img = await loadStickerImg(def);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.scale(p.scale, p.scale);
      ctx.drawImage(img, -def.w / 2, -def.h / 2, def.w, def.h);
      ctx.restore();
    }
    const toBlob = (type: string, q?: number) =>
      new Promise<Blob | null>((res) => out.toBlob(res, type, q));
    const webp = await toBlob("image/webp", 0.82);
    if (webp && webp.type === "image/webp") return webp;
    const png = await toBlob("image/png");
    if (!png) throw new Error("export failed");
    return png;
  };

  const isCanvasEmpty = () => {
    const s = ctxOf(snowRef.current)!.getImageData(0, 0, W, H).data;
    const p = ctxOf(paintRef.current)!.getImageData(0, 0, W, H).data;
    for (let i = 3; i < s.length; i += 16) if (s[i] > 0 || p[i] > 0) return false;
    return stickers.length === 0;
  };

  const save = async () => {
    setError(null);
    if (!name.trim() || !dept.trim()) return setError("ใส่ชื่อเล่นและแผนกก่อนนะ");
    if (!snowmanName.trim()) return setError("ตั้งชื่อให้ตุ๊กตาหิมะก่อนนะ");
    if (!wish.trim()) return setError("เขียนคำอธิษฐานสักนิดนะ");
    if (!/^\d{4}$/.test(pin)) return setError("ตั้ง PIN เป็นตัวเลข 4 หลัก");
    if (isCanvasEmpty()) return setError("ยังไม่ได้ปั้นอะไรเลย ลองกด 'ให้ซานต้าเสกให้' ดูสิ");
    setSaving(true);
    try {
      const nextId = { ...identity, name: name.trim(), dept: dept.trim() };
      onIdentityChange(nextId);
      const blob = await exportBlob();
      const fd = new FormData();
      fd.append("image", blob, blob.type === "image/webp" ? "snowman.webp" : "snowman.png");
      fd.append("owner_uuid", nextId.uuid);
      fd.append("owner_name", nextId.name);
      fd.append("department", nextId.dept);
      fd.append("snowman_name", snowmanName.trim());
      fd.append("wish_message", wish.trim());
      fd.append("pin_code", pin);
      fd.append("has_shield", String(hasShield));
      await api("/api/snowmen", { method: "POST", body: fd });
      savePin(pin);
      onCreated();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง");
    } finally {
      setSaving(false);
    }
  };

  const sel = stickers.find((s) => s.uid === selected) ?? null;

  const toolBtn = (t: Tool, icon: React.ReactNode, label: string) => (
    <button
      key={t}
      onClick={() => setTool(t)}
      className={`flex flex-col items-center gap-0.5 rounded-xl px-2 py-1.5 text-[11px] font-medium transition ${
        tool === t ? "bg-[var(--berry)] text-white shadow-md" : "bg-white/70 text-slate-700 hover:bg-white"
      }`}
    >
      {icon}
      {label}
    </button>
  );

  return (
    <motion.div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-[#0b1430]/70 p-2 backdrop-blur-sm sm:p-4"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      <motion.div
        initial={{ y: 30, scale: 0.97 }}
        animate={{ y: 0, scale: 1 }}
        className="frost relative flex max-h-full w-full max-w-5xl flex-col overflow-hidden rounded-3xl"
      >
        <div className="flex items-center justify-between border-b border-white/50 px-5 py-3">
          <h2 className="font-display text-xl text-[var(--ink)]">☃️ สตูดิโอปั้นตุ๊กตาหิมะ</h2>
          <button onClick={onClose} className="rounded-full p-1.5 text-slate-600 hover:bg-white/70" aria-label="ปิด">
            <X size={20} />
          </button>
        </div>

        <div className="grid flex-1 gap-4 overflow-y-auto p-4 md:grid-cols-[1fr_300px_1fr] md:gap-5 md:p-5">
          {/* ---- เครื่องมือ ---- */}
          <div className="order-2 flex flex-col gap-3 md:order-1">
            <div className="grid grid-cols-4 gap-1.5">
              {toolBtn("snow", <Brush size={18} />, "พอกหิมะ")}
              {toolBtn("eraser", <Eraser size={18} />, "แกะสลัก")}
              {toolBtn("paint", <Paintbrush size={18} />, "พู่กัน")}
              {toolBtn("sticker", <Sticker size={18} />, "สติกเกอร์")}
            </div>

            {(tool === "snow" || tool === "eraser") && (
              <label className="panel-label">
                ขนาดหัวแปรง: {snowSize}px
                <input type="range" min={6} max={50} value={snowSize} onChange={(e) => setSnowSize(+e.target.value)} />
              </label>
            )}
            {tool === "paint" && (
              <>
                <div className="flex flex-wrap gap-2">
                  {PAINT_COLORS.map((p) => (
                    <button
                      key={p.c}
                      title={p.label}
                      onClick={() => setPaintColor(p.c)}
                      className={`h-8 w-8 rounded-full border-2 transition ${
                        paintColor === p.c ? "scale-110 border-[var(--ink)]" : "border-white"
                      }`}
                      style={{ background: p.c }}
                    />
                  ))}
                </div>
                <label className="panel-label">
                  ขนาดเส้น: {paintSize}px
                  <input type="range" min={2} max={20} value={paintSize} onChange={(e) => setPaintSize(+e.target.value)} />
                </label>
              </>
            )}

            <div className="grid grid-cols-2 gap-1.5">
              <button className="btn-soft" onClick={() => placePreset(2)}>⛄ โครง 2 ก้อน</button>
              <button className="btn-soft" onClick={() => placePreset(3)}>☃️ โครง 3 ก้อน</button>
              <button className="btn-soft" onClick={undo} disabled={undoCount === 0}>
                <Undo2 size={15} /> ย้อนกลับ
              </button>
              <button className="btn-soft" onClick={() => clearAll()}>
                <Trash2 size={15} /> ล้างทั้งหมด
              </button>
            </div>
            <button
              onClick={santaMagic}
              className="flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[var(--berry)] to-[#ff7a59] px-4 py-3 font-display text-white shadow-lg transition hover:brightness-110 active:scale-[.98]"
            >
              <Wand2 size={18} /> ให้ซานต้าเสกให้!
            </button>

            {sel && (
              <div className="rounded-2xl bg-white/70 p-3 text-sm">
                <div className="mb-2 flex items-center justify-between font-medium">
                  <span>{STICKER_MAP[sel.type].label}</span>
                  <button onClick={deleteSelected} className="text-[var(--berry)]" aria-label="ลบสติกเกอร์">
                    <Trash2 size={16} />
                  </button>
                </div>
                <label className="panel-label">
                  ขนาด {Math.round(sel.scale * 100)}%
                  <input
                    type="range" min={30} max={300} value={Math.round(sel.scale * 100)}
                    onChange={(e) => updateSelected({ scale: +e.target.value / 100 })}
                  />
                </label>
                <label className="panel-label">
                  หมุน {Math.round((sel.rot * 180) / Math.PI)}°
                  <input
                    type="range" min={-180} max={180} value={Math.round((sel.rot * 180) / Math.PI)}
                    onChange={(e) => updateSelected({ rot: (+e.target.value * Math.PI) / 180 })}
                  />
                </label>
              </div>
            )}
          </div>

          {/* ---- กระดานปั้น ---- */}
          <div className="order-1 flex flex-col items-center gap-2 md:order-2">
            <div
              ref={boardRef}
              className="checker relative touch-none select-none overflow-hidden rounded-2xl shadow-inner ring-2 ring-white"
              style={{ width: W, height: H, cursor: tool === "sticker" ? "default" : "crosshair" }}
              onPointerDown={onBoardDown}
              onPointerMove={onBoardMove}
              onPointerUp={onBoardUp}
              onPointerLeave={onBoardUp}
            >
              <canvas ref={snowRef} width={W} height={H} className="absolute inset-0" />
              <canvas ref={paintRef} width={W} height={H} className="absolute inset-0" />
              {stickers.map((p) => {
                const def = STICKER_MAP[p.type];
                const isSel = p.uid === selected;
                return (
                  <div
                    key={p.uid}
                    onPointerDown={(e) => onStickerDown(e, p)}
                    className="absolute"
                    style={{
                      left: p.x,
                      top: p.y,
                      width: def.w,
                      height: def.h,
                      transform: `translate(-50%,-50%) rotate(${p.rot}rad) scale(${p.scale})`,
                      cursor: "move",
                      pointerEvents: tool === "sticker" || isSel ? "auto" : "none",
                    }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={stickerUrl(def)} alt={def.label} draggable={false} className="h-full w-full" />
                    {isSel && (
                      <>
                        <div className="pointer-events-none absolute -inset-1 rounded border-2 border-dashed border-[var(--berry)]" />
                        <button
                          onPointerDown={(e) => onHandleDown(e, p)}
                          className="absolute -bottom-3 -right-3 flex h-6 w-6 items-center justify-center rounded-full bg-[var(--berry)] text-white shadow"
                          style={{ transform: `scale(${1 / p.scale})`, cursor: "grab" }}
                          aria-label="หมุนและย่อขยาย"
                        >
                          <RotateCw size={13} />
                        </button>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
            <p className="text-center text-xs text-slate-600">
              {tool === "sticker"
                ? "ลากเพื่อย้าย · จับปุ่มแดงมุมขวาล่างเพื่อหมุน/ย่อขยาย"
                : "ลากนิ้ว/เมาส์บนกระดานเพื่อปั้น"}
            </p>
            {hasShield && (
              <p className="flex items-center gap-1 rounded-full bg-sky-100 px-3 py-1 text-xs font-medium text-sky-800">
                <Shield size={13} /> มีโล่! กันการโจมตีครั้งแรกได้ 100%
              </p>
            )}
          </div>

          {/* ---- ถาดสติกเกอร์ + ฟอร์ม ---- */}
          <div className="order-3 flex flex-col gap-3">
            <div>
              <p className="mb-1.5 text-sm font-medium text-slate-700">ถาดไอเทม (คลิกเพื่อแปะ)</p>
              <div className="grid grid-cols-5 gap-1.5">
                {STICKERS.map((s) => (
                  <button
                    key={s.id}
                    title={s.label + (s.shield ? " (ได้โล่)" : "")}
                    onClick={() => {
                      const uid = addSticker(s.id);
                      setTool("sticker");
                      setSelected(uid);
                    }}
                    className="relative flex aspect-square items-center justify-center rounded-xl bg-white/80 p-1.5 transition hover:-translate-y-0.5 hover:bg-white hover:shadow"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={stickerUrl(s)} alt={s.label} className="max-h-full max-w-full" />
                    {s.shield && <span className="absolute -right-1 -top-1 text-[11px]">🛡️</span>}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <input className="field" placeholder="ชื่อเล่นคุณ" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} />
              <input className="field" placeholder="แผนก" value={dept} maxLength={40} onChange={(e) => setDept(e.target.value)} />
            </div>
            <input className="field" placeholder="ตั้งชื่อตุ๊กตาหิมะ" value={snowmanName} maxLength={40} onChange={(e) => setSnowmanName(e.target.value)} />
            <textarea
              className="field min-h-20 resize-none"
              placeholder="คำอธิษฐานปีใหม่ของคุณ ✨"
              value={wish}
              maxLength={280}
              onChange={(e) => setWish(e.target.value)}
            />
            <label className="text-xs text-slate-600">
              PIN 4 หลัก (ใช้กู้ชีพตุ๊กตาจากเครื่องอื่น อย่าลืมนะ!)
              <input
                className="field mt-1 tracking-[0.5em]"
                inputMode="numeric"
                maxLength={4}
                placeholder="••••"
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
              />
            </label>
            {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
            <button
              onClick={save}
              disabled={saving}
              className="flex items-center justify-center gap-2 rounded-2xl bg-[var(--pine)] px-4 py-3 font-display text-white shadow-lg transition hover:brightness-110 disabled:opacity-60"
            >
              {saving ? <Loader2 className="animate-spin" size={18} /> : <Save size={18} />}
              {saving ? "กำลังพาไปยืนหน้าตึก..." : "บันทึก & วางที่ลานหน้าตึก"}
            </button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
