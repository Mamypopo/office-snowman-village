"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Loader2, X } from "lucide-react";
import { REVIVE_MIN_MS } from "@/lib/constants";

/**
 * มินิเกมคืนชีพ "ซ้อนก้อนหิมะ"
 * ก้อนหิมะแกว่งซ้าย-ขวา แตะ (หรือกด Space) เพื่อปล่อยให้ตกลงซ้อนกัน 3 ก้อน ฐาน → ตัว → หัว
 * ปล่อยเบี้ยวเกินไปก้อนจะกลิ้งตกจอ ต้องปล่อยก้อนนั้นใหม่ · ก้อนบนแกว่งเร็วขึ้นเรื่อยๆ
 */

const W = 300;
const H = 360;
const CX = W / 2;
const GROUND = H - 42;
const TOP_Y = 64;
const AMP = 104;
const GRAVITY = 2600;
const RADII = [48, 36, 26];
const SPEED = [2.1, 2.8, 3.6]; // rad/s
const TOL = [30, 20, 14]; // px: ห่างจากกึ่งกลางได้ไม่เกินเท่านี้
const LABEL = ["ฐาน", "ตัว", "หัว"];

interface Ball {
  x: number;
  y: number;
  r: number;
  /** 0..1 ยุบตัวตอนเพิ่งตกลงมา */
  squash: number;
}

interface Falling {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  miss: boolean;
}

type Phase = "swing" | "fall" | "done";

interface Props {
  snowmanName: string;
  /** เริ่มเกม: ให้เซิร์ฟเวอร์จดเวลา คืน false = เริ่มไม่ได้ (ปิดเกม) */
  onStart: () => Promise<boolean>;
  /** ซ้อนครบ 3 ก้อน: ขอคืนชีพ */
  onFinish: () => Promise<boolean>;
  onClose: () => void;
}

export default function StackGame({ snowmanName, onStart, onFinish, onClose }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [level, setLevel] = useState(0);
  const [misses, setMisses] = useState(0);
  const [flash, setFlash] = useState<{ key: number; text: string; good: boolean } | null>(null);
  const [status, setStatus] = useState<"play" | "magic" | "error">("play");
  const startedAt = useRef(0);
  const dropRef = useRef<() => void>(() => {});
  const finishRef = useRef<() => void>(() => {});

  // ให้ callback ล่าสุดเสมอ โดยไม่ต้องรีสตาร์ทลูปเกม
  const onFinishRef = useRef(onFinish);
  const onStartRef = useRef(onStart);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onFinishRef.current = onFinish;
    onStartRef.current = onStart;
    onCloseRef.current = onClose;
  });

  // เริ่มจับเวลาหลังเซิร์ฟเวอร์ตอบรับแล้วเท่านั้น (เซิร์ฟเวอร์จดเวลาก่อนตอบเสมอ นาฬิกาเราจึงไม่มีทางเร็วกว่า)
  const startReady = useRef<Promise<boolean>>(Promise.resolve(false));
  useEffect(() => {
    let live = true;
    startReady.current = onStartRef.current().then((ok) => {
      if (ok) startedAt.current = Date.now();
      else if (live) onCloseRef.current();
      return ok;
    });
    return () => {
      live = false;
    };
  }, []);

  // ซ้อนครบ 3 ก้อน → โชว์หน้าตุ๊กตา รอครบเวลาขั้นต่ำที่เซิร์ฟเวอร์กำหนด แล้วขอคืนชีพ
  const reviveNow = async () => {
    setStatus("magic");
    if (!(await startReady.current)) return;
    const wait = Math.max(1800, REVIVE_MIN_MS + 600 - (Date.now() - startedAt.current));
    await new Promise((r) => setTimeout(r, wait));
    const ok = await onFinishRef.current();
    if (ok) onCloseRef.current();
    else setStatus("error");
  };
  useEffect(() => {
    finishRef.current = () => void reviveNow();
  });

  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = W * dpr;
    cv.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const stack: Ball[] = [];
    let phase: Phase = "swing";
    let lvl = 0;
    let swingT = 0;
    let swingPhase = Math.random() * Math.PI * 2;
    let fall: Falling | null = null;
    let doneT = 0;
    const flakes = Array.from({ length: 34 }, () => ({
      x: Math.random() * W,
      y: Math.random() * H,
      r: 0.8 + Math.random() * 1.8,
      v: 14 + Math.random() * 26,
      d: Math.random() * Math.PI * 2,
    }));

    const swingX = () => CX + AMP * Math.sin(SPEED[lvl] * swingT + swingPhase);
    const targetX = () => (lvl === 0 ? CX : stack[lvl - 1].x);
    const landY = () => {
      const r = RADII[lvl];
      if (lvl === 0) return GROUND - r * 0.82;
      const below = stack[lvl - 1];
      return below.y - below.r * 0.78 - r * 0.78;
    };

    dropRef.current = () => {
      if (phase !== "swing") return;
      phase = "fall";
      fall = { x: swingX(), y: TOP_Y, vx: 0, vy: 0, rot: 0, miss: false };
    };

    const nextBall = () => {
      phase = "swing";
      swingT = 0;
      swingPhase = Math.random() * Math.PI * 2;
      fall = null;
    };

    const drawBall = (x: number, y: number, r: number, squash = 0, rot = 0) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.scale(1 + squash * 0.12, 1 - squash * 0.12);
      const g = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r);
      g.addColorStop(0, "#ffffff");
      g.addColorStop(0.65, "#f1f6fc");
      g.addColorStop(1, "#c9dbef");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(110,140,180,0.35)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      // ลายหิมะเล็กๆ ให้เห็นว่ากลิ้ง
      ctx.fillStyle = "rgba(150,175,210,0.35)";
      ctx.beginPath();
      ctx.arc(r * 0.35, r * 0.25, r * 0.09, 0, Math.PI * 2);
      ctx.arc(-r * 0.2, r * 0.45, r * 0.06, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    const drawFace = (k: number) => {
      const [base, body, head] = stack;
      ctx.save();
      ctx.globalAlpha = Math.min(1, k);
      // ตา
      ctx.fillStyle = "#1d2440";
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(head.x + s * head.r * 0.36, head.y - head.r * 0.15, head.r * 0.11, 0, Math.PI * 2);
        ctx.fill();
      }
      // จมูกแครอท
      ctx.fillStyle = "#ff8a2a";
      ctx.beginPath();
      ctx.moveTo(head.x - 1, head.y + head.r * 0.05);
      ctx.lineTo(head.x + head.r * 0.75, head.y + head.r * 0.2);
      ctx.lineTo(head.x - 1, head.y + head.r * 0.32);
      ctx.closePath();
      ctx.fill();
      // ยิ้ม
      ctx.strokeStyle = "#1d2440";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(head.x, head.y + head.r * 0.25, head.r * 0.42, Math.PI * 0.2, Math.PI * 0.8);
      ctx.stroke();
      // กระดุม
      ctx.fillStyle = "#1d2440";
      for (const dy of [-0.3, 0.15]) {
        ctx.beginPath();
        ctx.arc(body.x, body.y + body.r * dy, body.r * 0.08, 0, Math.PI * 2);
        ctx.fill();
      }
      // แขนกิ่งไม้
      ctx.strokeStyle = "#7a4a26";
      ctx.lineWidth = 3;
      ctx.lineCap = "round";
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(body.x + s * body.r * 0.85, body.y - body.r * 0.1);
        ctx.lineTo(body.x + s * body.r * 1.75, body.y - body.r * 0.75);
        ctx.moveTo(body.x + s * body.r * 1.45, body.y - body.r * 0.5);
        ctx.lineTo(body.x + s * body.r * 1.55, body.y - body.r * 0.95);
        ctx.stroke();
      }
      void base;
      ctx.restore();
    };

    let last = performance.now();
    let raf = 0;
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      // ---- อัปเดต ----
      if (phase === "swing") swingT += dt;
      for (const b of stack) b.squash = Math.max(0, b.squash - dt * 4);
      if (phase === "fall" && fall) {
        fall.vy += GRAVITY * dt;
        fall.y += fall.vy * dt;
        fall.x += fall.vx * dt;
        if (fall.miss) {
          fall.rot += (fall.vx > 0 ? 1 : -1) * dt * 7;
          if (fall.y - RADII[lvl] > H) {
            setMisses((m) => m + 1);
            nextBall();
          }
        } else if (fall.y >= landY()) {
          const dx = fall.x - targetX();
          if (Math.abs(dx) <= TOL[lvl]) {
            stack.push({ x: fall.x, y: landY(), r: RADII[lvl], squash: 1 });
            const perfect = Math.abs(dx) <= TOL[lvl] * 0.3;
            setFlash({ key: now, text: perfect ? "เป๊ะ! ✨" : "ดี!", good: true });
            lvl += 1;
            setLevel(lvl);
            if (lvl >= RADII.length) {
              phase = "done";
              doneT = 0;
              fall = null;
              finishRef.current();
            } else nextBall();
          } else {
            // เบี้ยว: กลิ้งตกจากขอบ
            fall.miss = true;
            fall.y = landY();
            fall.vy = -260;
            fall.vx = (dx > 0 ? 1 : -1) * 190;
            setFlash({ key: now, text: "เบี้ยว! ลองใหม่", good: false });
          }
        }
      }
      if (phase === "done") doneT += dt;
      for (const f of flakes) {
        f.y += f.v * dt;
        f.d += dt;
        f.x += Math.sin(f.d) * 0.25;
        if (f.y > H) {
          f.y = -4;
          f.x = Math.random() * W;
        }
      }

      // ---- วาด ----
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, "#21365f");
      sky.addColorStop(1, "#5d86b8");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      ctx.fillStyle = "rgba(255,255,255,0.8)";
      for (const f of flakes) {
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // พื้นหิมะ
      ctx.fillStyle = "#eef4fb";
      ctx.beginPath();
      ctx.moveTo(0, GROUND);
      ctx.quadraticCurveTo(W / 2, GROUND - 22, W, GROUND);
      ctx.lineTo(W, H);
      ctx.lineTo(0, H);
      ctx.closePath();
      ctx.fill();

      // จุดวางฐาน (เฉพาะก้อนแรก)
      if (lvl === 0) {
        ctx.save();
        ctx.setLineDash([5, 5]);
        ctx.strokeStyle = "rgba(60,120,200,0.7)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(CX, GROUND - 8, TOL[0] + RADII[0] * 0.6, 9, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // เงาฐาน
      if (stack.length) {
        ctx.fillStyle = "rgba(40,70,120,0.18)";
        ctx.beginPath();
        ctx.ellipse(stack[0].x, GROUND - 4, stack[0].r * 0.95, 8, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      for (const b of stack) drawBall(b.x, b.y, b.r, b.squash);

      if (phase === "swing") {
        const x = swingX();
        const ok = Math.abs(x - targetX()) <= TOL[lvl];
        // เส้นเล็งช่วยกะ
        ctx.save();
        ctx.setLineDash([3, 6]);
        ctx.strokeStyle = ok ? "rgba(90,230,140,0.95)" : "rgba(255,255,255,0.45)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x, TOP_Y + RADII[lvl]);
        ctx.lineTo(x, landY());
        ctx.stroke();
        ctx.restore();
        // เชือกห้อย
        ctx.strokeStyle = "rgba(255,255,255,0.5)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(CX, 0);
        ctx.lineTo(x, TOP_Y - RADII[lvl]);
        ctx.stroke();
        drawBall(x, TOP_Y, RADII[lvl]);
      } else if (phase === "fall" && fall) {
        drawBall(fall.x, fall.y, RADII[lvl], 0, fall.rot);
      } else if (phase === "done") {
        drawFace(doneT * 2.5);
      }

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    const onKey = (e: KeyboardEvent) => {
      if (e.code === "Space" || e.code === "Enter") {
        e.preventDefault();
        dropRef.current();
      } else if (e.key === "Escape") onCloseRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  const hint =
    status !== "play" || level >= LABEL.length
      ? null
      : level === 0
        ? "ปล่อยก้อนฐานลงในวงประ"
        : `ปล่อยก้อน${LABEL[level]}ให้ตรงก้อน${LABEL[level - 1]}`;

  return (
    <motion.div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-[#0b1430]/60 p-3"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={(e) => e.stopPropagation()}
    >
      <motion.div
        initial={{ scale: 0.92, y: 20 }}
        animate={{ scale: 1, y: 0 }}
        className="frost relative w-full max-w-[340px] overflow-hidden rounded-3xl p-4"
      >
        <button onClick={onClose} className="absolute right-3 top-3 z-10 rounded-full bg-white/70 p-1.5 hover:bg-white" aria-label="ปิด">
          <X size={18} />
        </button>
        <h3 className="pr-8 font-display text-lg text-[var(--ink)]">⛄ ซ้อนก้อนหิมะคืนชีพ</h3>
        <p className="truncate text-xs text-slate-600">ปั้น &ldquo;{snowmanName}&rdquo; กลับมา · ซ้อนให้ครบ 3 ก้อน</p>

        <div className="relative mt-3 select-none">
          <canvas
            ref={canvasRef}
            role="button"
            tabIndex={0}
            aria-label="แตะเพื่อปล่อยก้อนหิมะ (หรือกด Space)"
            onPointerDown={(e) => {
              e.preventDefault();
              dropRef.current();
            }}
            className="mx-auto block w-full max-w-[300px] cursor-pointer touch-none rounded-2xl shadow-inner"
            style={{ aspectRatio: `${W} / ${H}` }}
          />
          <div className="pointer-events-none absolute inset-x-0 top-2 flex justify-center gap-1.5">
            {RADII.map((_, i) => (
              <span
                key={i}
                className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                  i < level ? "bg-emerald-400 text-white" : i === level ? "bg-white text-[var(--ink)]" : "bg-white/30 text-white"
                }`}
              >
                {LABEL[i]}
              </span>
            ))}
          </div>
          {flash && (
            <motion.div
              key={flash.key}
              initial={{ opacity: 0, y: 6, scale: 0.9 }}
              animate={{ opacity: [0, 1, 1, 0], y: -10, scale: 1 }}
              transition={{ duration: 0.9 }}
              className={`pointer-events-none absolute inset-x-0 top-1/3 text-center font-display text-2xl drop-shadow ${
                flash.good ? "text-emerald-300" : "text-rose-300"
              }`}
            >
              {flash.text}
            </motion.div>
          )}
          {status !== "play" && (
            <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center">
              <span className="flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-1 text-sm font-semibold text-[var(--ink)] shadow">
                {status === "magic" ? (
                  <>
                    <Loader2 size={14} className="animate-spin" /> ✨ กำลังเสกชีวิต…
                  </>
                ) : (
                  <>
                    ยังคืนชีพไม่สำเร็จ
                    <button
                      type="button"
                      onClick={() => void reviveNow()}
                      className="pointer-events-auto rounded-full bg-sky-500 px-2.5 py-0.5 text-white hover:brightness-110"
                    >
                      ลองอีกครั้ง
                    </button>
                  </>
                )}
              </span>
            </div>
          )}
        </div>

        <p className="mt-2 min-h-5 text-center text-sm text-[var(--ink)]">
          {hint && (
            <>
              👆 แตะเพื่อปล่อย · {hint}
              {misses > 0 && <span className="text-slate-500"> (พลาด {misses})</span>}
            </>
          )}
        </p>
      </motion.div>
    </motion.div>
  );
}
