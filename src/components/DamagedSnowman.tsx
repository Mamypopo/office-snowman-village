"use client";

/**
 * วาดตุ๊กตาหิมะตามสภาพความเสียหาย (ใช้ร่วมกันทั้งบนลาน / การ์ด / อัลบั้ม)
 *  - โดนตี (HP ลด): รอยบุบแหว่งที่ขอบ + รอยร้าว เพิ่มขึ้นตามความเสียหาย + เศษหิมะร่วง
 *  - ถูกถล่มยับ: หั่นรูปจริงเป็นก้อนๆ ปลิวแตกกระจายลงกองหิมะ มีจมูกแครอท/กระดุมถ่าน/กิ่งไม้/หมวกโผล่
 *    แล้วน้ำค่อยๆ ซึมเป็นแอ่ง
 * ทุกอย่างสุ่มแบบคงที่จาก id ของตุ๊กตา ภาพจึงไม่เปลี่ยนทุกครั้งที่ re-render
 */

import { motion } from "framer-motion";
import { useEffect, useId, useLayoutEffect, useMemo, useState, type CSSProperties, type MouseEvent } from "react";
import type { PublicSnowman } from "@/lib/types";

export function damageState(s: Pick<PublicSnowman, "hp" | "max_hp" | "status">) {
  if (s.status === "MELTED" || s.hp <= 0) return "melted" as const;
  return s.hp / s.max_hp <= 0.5 ? ("hurt" as const) : ("ok" as const);
}

const W = 300;
const H = 360;
const CELL = 10;
/** ความละเอียดตอนวาดรอยแตก/ก้อนหิมะ (เท่าของ 300x360) ให้คมในหน้าดูใกล้ๆ */
const K = 2;

type Art = {
  img: HTMLImageElement;
  /** null = อ่านพิกเซลไม่ได้ (รูปข้ามโดเมนไม่มี CORS) → ใช้ภาพเรียบๆ แทน */
  alpha: Uint8ClampedArray | null;
  bbox: { x: number; y: number; w: number; h: number };
  /** จุดขอบตุ๊กตา (หน่วยพิกเซล) + ทิศที่ชี้ออกนอกตัว */
  edges: { x: number; y: number; nx: number; ny: number }[];
};

type Chunk = { src: string; x: number; y: number; w: number; h: number };

const artCache = new Map<string, Promise<Art>>();
const chunkCache = new Map<string, Chunk[]>();
/** สภาพล่าสุดที่เคยเห็นของแต่ละตัว ใช้ตรวจว่า "เพิ่งแตก" (อยู่รอดข้ามการ remount) */
const seenState = new Map<string, ReturnType<typeof damageState>>();

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

function rng(seedStr: string) {
  let h = 1779033703 ^ seedStr.length;
  for (let i = 0; i < seedStr.length; i++) {
    h = Math.imul(h ^ seedStr.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function loadImg(url: string, cors: boolean) {
  return new Promise<HTMLImageElement>((res, rej) => {
    const img = new Image();
    if (cors) img.crossOrigin = "anonymous";
    img.onload = () => res(img);
    img.onerror = rej;
    img.src = url;
  });
}

function analyse(img: HTMLImageElement): Art {
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0, W, H);
  let data: Uint8ClampedArray;
  try {
    data = ctx.getImageData(0, 0, W, H).data;
  } catch {
    return { img, alpha: null, bbox: { x: W * 0.15, y: H * 0.1, w: W * 0.7, h: H * 0.85 }, edges: [] };
  }
  const alpha = new Uint8ClampedArray(W * H);
  let x0 = W, y0 = H, x1 = 0, y1 = 0;
  for (let i = 0; i < W * H; i++) {
    const a = data[i * 4 + 3];
    alpha[i] = a;
    if (a > 24) {
      const x = i % W, y = (i / W) | 0;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
  }
  if (x1 <= x0) return { img, alpha: null, bbox: { x: 0, y: 0, w: W, h: H }, edges: [] };

  // ตารางหยาบ: ช่องไหนทึบ
  const gw = W / CELL, gh = H / CELL;
  const solid = (gx: number, gy: number) => {
    if (gx < 0 || gy < 0 || gx >= gw || gy >= gh) return false;
    let n = 0;
    for (let y = 0; y < CELL; y += 2) for (let x = 0; x < CELL; x += 2) if (alpha[(gy * CELL + y) * W + gx * CELL + x] > 80) n++;
    return n > 12;
  };
  const grid: boolean[] = [];
  for (let gy = 0; gy < gh; gy++) for (let gx = 0; gx < gw; gx++) grid.push(solid(gx, gy));
  const at = (gx: number, gy: number) => gx >= 0 && gy >= 0 && gx < gw && gy < gh && grid[gy * gw + gx];
  const edges: Art["edges"] = [];
  const baseLine = y1 - (y1 - y0) * 0.1; // ไม่กัดโคนที่ติดพื้น
  for (let gy = 0; gy < gh; gy++)
    for (let gx = 0; gx < gw; gx++) {
      if (!at(gx, gy)) continue;
      let nx = 0, ny = 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]])
        if (!at(gx + dx, gy + dy)) {
          nx += dx;
          ny += dy;
        }
      const cy = gy * CELL + CELL / 2;
      if ((nx || ny) && cy < baseLine) {
        const len = Math.hypot(nx, ny);
        edges.push({ x: gx * CELL + CELL / 2, y: cy, nx: nx / len, ny: ny / len });
      }
    }
  return { img, alpha, bbox: { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 }, edges };
}

/** ภาพที่โหลด+วิเคราะห์เสร็จแล้ว (อ่านแบบ sync ได้ ใช้ตรวจว่าคลิกโดนเนื้อตุ๊กตาจริงไหม) */
const artReady = new Map<string, Art>();

/**
 * จุด (u, v) ในกรอบภาพ (0..1 จากซ้ายบน) ทึบหรือไม่ โดยเผื่อรัศมีรอบๆ นิดหน่อยให้คลิกง่าย
 * คืน null ถ้ายังไม่รู้ (ภาพยังไม่โหลด หรืออ่านพิกเซลไม่ได้)
 */
export function artHitAt(url: string, u: number, v: number, pad = 8): boolean | null {
  const art = artReady.get(url);
  if (!art?.alpha) return null;
  const cx = Math.round(u * W), cy = Math.round(v * H);
  for (let dy = -pad; dy <= pad; dy += 2)
    for (let dx = -pad; dx <= pad; dx += 2) {
      const x = cx + dx, y = cy + dy;
      if (x >= 0 && y >= 0 && x < W && y < H && art.alpha[y * W + x] > 40) return true;
    }
  return false;
}

/** จุดกึ่งกลางเนื้อตุ๊กตาในกรอบภาพ (0..1) ใช้หาตัวที่ใกล้จุดคลิกที่สุด */
export function artCenter(url: string): { u: number; v: number } | null {
  const b = artReady.get(url)?.bbox;
  return b ? { u: (b.x + b.w / 2) / W, v: (b.y + b.h / 2) / H } : null;
}

function loadArt(url: string) {
  let p = artCache.get(url);
  if (!p) {
    const local = url.startsWith("data:") || url.startsWith("blob:");
    p = loadImg(url, !local)
      .catch(() => loadImg(url, false))
      .then(analyse)
      .then((a) => (artReady.set(url, a), a));
    p.catch(() => artCache.delete(url));
    artCache.set(url, p);
  }
  return p;
}

function useArt(url: string) {
  const [art, setArt] = useState<Art | null>(null);
  useEffect(() => {
    let live = true;
    setArt(null);
    loadArt(url).then(
      (a) => live && setArt(a),
      () => {},
    );
    return () => {
      live = false;
    };
  }, [url]);
  return art;
}

/** รอยบุบ + รอยร้าว ตามสัดส่วนความเสียหาย d (0..1) */
function drawDamage(ctx: CanvasRenderingContext2D, art: Art, seed: string, d: number) {
  ctx.setTransform(K, 0, 0, K, 0, 0);
  ctx.clearRect(0, 0, W, H);
  ctx.globalCompositeOperation = "source-over";
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(art.img, 0, 0, W, H);
  if (!art.alpha || d <= 0) return;

  const r = rng(seed);
  // ลำดับรอยบุบคงที่: ยิ่งโดนมากก็เพิ่มรอยใหม่ รอยเดิมอยู่ที่เดิม
  const pool = [...art.edges];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const picked: typeof pool = [];
  for (const e of pool) {
    if (picked.length >= 7) break;
    if (picked.every((p) => Math.hypot(p.x - e.x, p.y - e.y) > 46)) picked.push(e);
  }
  const bites = picked.slice(0, Math.round(d * 7)).map((e) => {
    const rad = 11 + r() * 11;
    return { cx: e.x + e.nx * rad * 0.45, cy: e.y + e.ny * rad * 0.45, rad, sat: [r(), r(), r(), r()] };
  });

  // เงาด้านในรอยบุบ (หิมะยุบลงไปเป็นแอ่ง)
  ctx.globalCompositeOperation = "source-atop";
  for (const b of bites) {
    const g = ctx.createRadialGradient(b.cx, b.cy, b.rad * 0.9, b.cx, b.cy, b.rad + 9);
    g.addColorStop(0, "rgba(112,140,196,0.65)");
    g.addColorStop(1, "rgba(112,140,196,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(b.cx, b.cy, b.rad + 9, 0, Math.PI * 2);
    ctx.fill();
  }

  // รอยร้าว
  const cracks = Math.round(d * 5);
  const { bbox } = art;
  for (let k = 0; k < cracks; k++) {
    const from = bites[k % Math.max(1, bites.length)];
    let x = from ? from.cx - (from.cx - (bbox.x + bbox.w / 2)) * 0.25 : bbox.x + bbox.w * (0.3 + r() * 0.4);
    let y = from ? from.cy : bbox.y + bbox.h * (0.2 + r() * 0.6);
    let ang = Math.atan2(bbox.y + bbox.h / 2 - y, bbox.x + bbox.w / 2 - x) + (r() - 0.5) * 1.4;
    const pts: [number, number][] = [[x, y]];
    const segs = 4 + Math.floor(r() * 3);
    for (let s = 0; s < segs; s++) {
      ang += (r() - 0.5) * 1.1;
      const len = 7 + r() * 10;
      x += Math.cos(ang) * len;
      y += Math.sin(ang) * len;
      pts.push([x, y]);
    }
    const branchAt = 1 + Math.floor(r() * (segs - 1));
    const bAng = ang + (r() > 0.5 ? 1 : -1) * (0.6 + r() * 0.5);
    const [bx, by] = pts[branchAt];
    const branch: [number, number][] = [[bx, by], [bx + Math.cos(bAng) * 9, by + Math.sin(bAng) * 9], [bx + Math.cos(bAng + 0.3) * 16, by + Math.sin(bAng + 0.3) * 16]];
    for (const [line, off, col, lw] of [
      [pts, 1, "rgba(255,255,255,0.85)", 1.2],
      [pts, 0, "rgba(78,104,160,0.8)", 1.7],
      [branch, 0, "rgba(78,104,160,0.65)", 1.2],
    ] as const) {
      ctx.strokeStyle = col;
      ctx.lineWidth = lw;
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      ctx.beginPath();
      line.forEach(([px, py], i) => (i ? ctx.lineTo(px + off, py + off) : ctx.moveTo(px + off, py + off)));
      ctx.stroke();
    }
  }

  // เจาะรอยบุบออก (ขอบหยักด้วยวงเล็กรอบๆ)
  ctx.globalCompositeOperation = "destination-out";
  ctx.fillStyle = "#000";
  for (const b of bites) {
    ctx.beginPath();
    ctx.arc(b.cx, b.cy, b.rad, 0, Math.PI * 2);
    ctx.fill();
    b.sat.forEach((v, i) => {
      const a = (i / 4) * Math.PI * 2 + v * 1.4;
      ctx.beginPath();
      ctx.arc(b.cx + Math.cos(a) * b.rad * 0.85, b.cy + Math.sin(a) * b.rad * 0.85, 3 + v * 4, 0, Math.PI * 2);
      ctx.fill();
    });
  }
  ctx.globalCompositeOperation = "source-over";
}

/** หั่นรูปเป็นก้อนหิมะหยักๆ (jittered grid) ตัดก้อนที่แทบว่างทิ้ง */
function makeChunks(art: Art, seed: string): Chunk[] {
  const key = `${seed}|${art.img.src}`;
  const hit = chunkCache.get(key);
  if (hit) return hit;
  if (!art.alpha) return [];
  const r = rng(seed + "chunks");
  const { bbox, alpha } = art;
  const cols = 3, rows = 4;
  const cw = bbox.w / cols, rh = bbox.h / rows;
  const v: [number, number][][] = [];
  for (let j = 0; j <= rows; j++) {
    v.push([]);
    for (let i = 0; i <= cols; i++) {
      const inner = i > 0 && i < cols && j > 0 && j < rows;
      const jx = inner ? (r() - 0.5) * cw * 0.55 : 0;
      const jy = j > 0 && j < rows ? (r() - 0.5) * rh * 0.55 : 0;
      v[j].push([bbox.x + i * cw + jx, bbox.y + j * rh + jy]);
    }
  }
  const out: Chunk[] = [];
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      const poly = [v[j][i], v[j][i + 1], v[j + 1][i + 1], v[j + 1][i]];
      const xs = poly.map((p) => p[0]), ys = poly.map((p) => p[1]);
      const x = Math.floor(Math.min(...xs)), y = Math.floor(Math.min(...ys));
      const w = Math.ceil(Math.max(...xs)) - x, h = Math.ceil(Math.max(...ys)) - y;
      // ความทึบในช่องนี้
      let n = 0, tot = 0;
      for (let yy = y; yy < y + h; yy += 3)
        for (let xx = x; xx < x + w; xx += 3) {
          tot++;
          if (xx >= 0 && yy >= 0 && xx < W && yy < H && alpha[yy * W + xx] > 80) n++;
        }
      if (!tot || n / tot < 0.14) continue;
      const c = document.createElement("canvas");
      c.width = w * K;
      c.height = h * K;
      const ctx = c.getContext("2d")!;
      ctx.scale(K, K);
      ctx.beginPath();
      poly.forEach(([px, py], k) => (k ? ctx.lineTo(px - x, py - y) : ctx.moveTo(px - x, py - y)));
      ctx.closePath();
      ctx.save();
      ctx.clip();
      ctx.drawImage(art.img, -x, -y, W, H);
      // เนื้อหิมะด้านในตรงรอยแตก
      ctx.globalCompositeOperation = "source-atop";
      ctx.strokeStyle = "rgba(176,198,236,0.95)";
      ctx.lineWidth = 5;
      ctx.stroke();
      ctx.restore();
      try {
        out.push({ src: c.toDataURL(), x, y, w, h });
      } catch {
        return [];
      }
    }
  chunkCache.set(key, out);
  return out;
}

interface Props {
  s: Pick<PublicSnowman, "id" | "image_url" | "hp" | "max_hp" | "status">;
  /** เศษหิมะร่วงตอนบาดเจ็บ (ปิดในภาพย่อเล็กๆ) */
  crumbs?: boolean;
  /** เปลี่ยนค่าเมื่อโดนตี → เศษหิมะกระเด็น */
  impactKey?: number;
  /** ใส่ให้ภาพตุ๊กตา (img/canvas) ตอนยังไม่แตก */
  artClassName?: string;
  artStyle?: CSSProperties;
  onArtClick?: (e: MouseEvent<HTMLElement>) => void;
  alt?: string;
  lazy?: boolean;
}

export default function DamagedSnowman({ s, crumbs = true, impactKey, artClassName = "", artStyle, onArtClick, alt = "", lazy }: Props) {
  const state = damageState(s);
  const d = state === "melted" ? 1 : Math.max(0, Math.min(1, 1 - s.hp / s.max_hp));
  const art = useArt(s.image_url);
  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null);

  // ตรวจว่า "เพิ่งแตกตอนนี้" (ทั้งระหว่างที่แสดงอยู่ และหลัง remount)
  const [breakKey, setBreakKey] = useState(0);
  useIsoLayoutEffect(() => {
    const prev = seenState.get(s.id);
    if (prev && prev !== "melted" && state === "melted") setBreakKey(Date.now());
    if (state !== "melted") setBreakKey(0);
    seenState.set(s.id, state);
  }, [s.id, state]);

  const damaged = state !== "melted" && d > 0.01 && !!art?.alpha;
  useEffect(() => {
    if (!damaged || !canvas || !art) return;
    drawDamage(canvas.getContext("2d")!, art, s.id, d);
  }, [damaged, canvas, art, s.id, d]);

  const box: CSSProperties = { width: "min(100cqw, 83.333cqh)", height: "min(100cqh, 120cqw)" };

  return (
    <div className="pointer-events-none absolute inset-0" style={{ containerType: "size" }}>
      <div className="absolute bottom-0 left-1/2 -translate-x-1/2" style={box}>
        {state === "melted" ? (
          <Rubble art={art} seed={s.id} breaking={breakKey > 0} key={breakKey} url={s.image_url} />
        ) : (
          <>
            {damaged ? (
              <canvas
                ref={setCanvas}
                width={W * K}
                height={H * K}
                role="img"
                aria-label={alt}
                onClick={onArtClick}
                className={`pointer-events-auto absolute inset-0 h-full w-full ${artClassName}`}
                style={{ transformOrigin: "50% 100%", rotate: `${-d * 4}deg`, ...artStyle }}
              />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={s.image_url}
                alt={alt}
                draggable={false}
                loading={lazy ? "lazy" : undefined}
                onClick={onArtClick}
                className={`pointer-events-auto absolute inset-0 h-full w-full object-contain ${artClassName}`}
                style={{ transformOrigin: "50% 100%", ...artStyle }}
              />
            )}
            {crumbs && art?.alpha && d > 0.2 && <Crumbs art={art} seed={s.id} n={Math.ceil(d * 4)} />}
            {impactKey ? <Impact key={impactKey} art={art} /> : null}
          </>
        )}
      </div>
    </div>
  );
}

/** เศษหิมะร่วงจากขอบรอยบุบเป็นระยะ */
function Crumbs({ art, seed, n }: { art: Art; seed: string; n: number }) {
  const list = useMemo(() => {
    const r = rng(seed + "crumb");
    const pts = art.edges.filter((e) => e.ny >= -0.2);
    return Array.from({ length: n }, (_, i) => {
      const e = pts[Math.floor(r() * pts.length)] ?? { x: W / 2, y: H / 2 };
      return { left: (e.x / W) * 100, top: (e.y / H) * 100, delay: i * 0.9 + r() * 1.2, size: 3 + r() * 3 };
    });
  }, [art, seed, n]);
  return (
    <>
      {list.map((c, i) => (
        <span
          key={i}
          className="snow-crumb"
          style={{ left: `${c.left}%`, top: `${c.top}%`, width: c.size, height: c.size, animationDelay: `${c.delay}s` }}
        />
      ))}
    </>
  );
}

/** เศษหิมะกระเด็นออกตอนโดนตี */
function Impact({ art }: { art: Art | null }) {
  const cx = art ? ((art.bbox.x + art.bbox.w / 2) / W) * 100 : 50;
  const cy = art ? ((art.bbox.y + art.bbox.h * 0.45) / H) * 100 : 50;
  const chips = useMemo(
    () =>
      Array.from({ length: 10 }, (_, i) => {
        const a = (i / 10) * Math.PI * 2 + Math.random() * 0.5;
        const dist = 30 + Math.random() * 30;
        return { dx: Math.cos(a) * dist, dy: Math.sin(a) * dist - 12, size: 3 + Math.random() * 4 };
      }),
    [],
  );
  return (
    <>
      {chips.map((c, i) => (
        <span
          key={i}
          className="snow-chip"
          style={{ left: `${cx}%`, top: `${cy}%`, width: c.size, height: c.size, ["--dx" as string]: `${c.dx}px`, ["--dy" as string]: `${c.dy}px` }}
        />
      ))}
    </>
  );
}

/** ซากตุ๊กตา: ก้อนหิมะจากรูปจริง + กองหิมะ + ของโผล่ + แอ่งน้ำ */
function Rubble({ art, seed, breaking, url }: { art: Art | null; seed: string; breaking: boolean; url: string }) {
  const uid = useId().replace(/:/g, "");
  const chunks = useMemo(() => (art ? makeChunks(art, seed) : []), [art, seed]);
  const r0 = rng(seed + "props");
  const hat = Math.floor(r0() * 3); // 0 ไม่มี, 1 หมวกทรงสูง, 2 หมวกไหมพรม
  const flip = r0() > 0.5;

  const rest = useMemo(() => {
    const r = rng(seed + "rest");
    // ก้อนใหญ่ๆ ก่อน ให้ตกลงกลางกอง
    const order = chunks.map((c, i) => ({ c, i, a: c.w * c.h })).sort((a, b) => b.a - a.a);
    return order.map(({ c, i }, k) => {
      const cx = ((c.x + c.w / 2) / W) * 100;
      const cy = ((c.y + c.h / 2) / H) * 100;
      const spread = 14 + k * 4.5;
      const tx = 50 + (r() - 0.5) * 2 * Math.min(spread, 36);
      const ty = 87 + r() * 8 - Math.max(0, 5 - k) * 1.2;
      return { i, c, dx: tx - cx, dy: ty - cy, rot: (r() - 0.5) * 140, cx, cy, delay: r() * 0.18, z: k };
    });
  }, [chunks, seed]);

  const drop = (delay: number) =>
    breaking
      ? { initial: { y: -24, opacity: 0 }, animate: { y: 0, opacity: 1 }, transition: { delay, duration: 0.45, ease: "easeIn" as const } }
      : { initial: false as const };

  const grow = breaking
    ? { initial: { scaleY: 0.15, opacity: 0 }, animate: { scaleY: 1, opacity: 1 }, transition: { delay: 0.45, duration: 0.55, ease: "easeOut" as const } }
    : { initial: false as const };

  return (
    <div className="snow-rubble absolute inset-0">
      {/* แอ่งน้ำซึม */}
      <div className={`puddle absolute left-1/2 ${breaking ? "puddle-seep" : ""}`} style={{ bottom: "-5%", width: "112%", height: "15%" }} />

      {/* ชั้นหลัง: กองหิมะ + กิ่งไม้ + หมวก */}
      <motion.svg {...grow} viewBox="0 0 100 120" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" style={{ originY: 1 }}>
        <defs>
          <linearGradient id={`pb${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ffffff" />
            <stop offset="1" stopColor="#d6e2f5" />
          </linearGradient>
        </defs>
        <path className="pile-back" d="M6 120 C7 106 16 99 27 98 C34 90 47 88 57 93 C69 89 84 95 90 106 C95 109 97 115 96 120 Z" fill={`url(#pb${uid})`} />
      </motion.svg>

      <motion.svg {...drop(0.55)} viewBox="0 0 100 120" className="absolute inset-0 h-full w-full overflow-visible">
        <g transform={flip ? "translate(100 0) scale(-1 1)" : undefined}>
          {/* กิ่งไม้ (แขน) ปักอยู่ */}
          <path d="M71 101 L84 85 M79 91 L85 92 M81 88 L80 82" stroke="#6b4426" strokeWidth="1.8" strokeLinecap="round" fill="none" />
          {hat === 1 && (
            <g transform="rotate(-24 33 96)">
              <rect x="25" y="94" width="16" height="2.6" rx="1.2" fill="#2a2a38" />
              <rect x="28" y="84" width="10" height="11" rx="1.2" fill="#33334a" />
              <rect x="28" y="91" width="10" height="2" fill="#c8243a" />
            </g>
          )}
          {hat === 2 && (
            <g transform="rotate(18 34 95)">
              <path d="M26 97 C26 88 42 88 42 97 Z" fill="#d6304a" />
              <rect x="25" y="95.5" width="18" height="3.4" rx="1.6" fill="#f3f3f8" />
              <circle cx="34" cy="87.5" r="2.6" fill="#f3f3f8" />
            </g>
          )}
        </g>
      </motion.svg>

      {/* ก้อนหิมะจากตัวตุ๊กตาจริง */}
      {rest.map(({ i, c, dx, dy, rot, cx, cy, delay }) => (
        <motion.div
          key={i}
          className="absolute inset-0"
          style={{ transformOrigin: `${cx}% ${cy}%` }}
          initial={breaking ? { x: "0%", y: "0%", rotate: 0 } : false}
          animate={
            breaking
              ? { x: ["0%", `${dx * 0.5}%`, `${dx}%`], y: ["0%", `${Math.min(-6, dy * 0.1 - 10)}%`, `${dy}%`], rotate: [0, rot * 0.6, rot] }
              : { x: `${dx}%`, y: `${dy}%`, rotate: rot }
          }
          transition={breaking ? { delay, duration: 0.85, times: [0, 0.35, 1], ease: ["easeOut", "easeIn"] } : { duration: 0 }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={c.src}
            alt=""
            draggable={false}
            className="absolute"
            style={{
              left: `${(c.x / W) * 100}%`,
              top: `${(c.y / H) * 100}%`,
              width: `${(c.w / W) * 100}%`,
              height: `${(c.h / H) * 100}%`,
              filter: "saturate(.75) drop-shadow(0 1px 1px rgba(40,50,100,.25))",
            }}
          />
        </motion.div>
      ))}

      {/* อ่านพิกเซลไม่ได้ (ไม่มี CORS): ใช้รูปเดิมจมลงกองหิมะแทน */}
      {art && !art.alpha && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={url}
          alt=""
          className="absolute inset-0 h-full w-full object-contain"
          style={{ transform: "translateY(52%) rotate(-12deg) scale(.7)", transformOrigin: "50% 100%", filter: "saturate(.6)" }}
        />
      )}

      {/* ชั้นหน้า: ขอบกองหิมะกลบก้อน + จมูกแครอท + กระดุมถ่าน */}
      <motion.svg {...grow} viewBox="0 0 100 120" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" style={{ originY: 1 }}>
        <defs>
          <linearGradient id={`pf${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ffffff" />
            <stop offset="1" stopColor="#e3ebf8" />
          </linearGradient>
        </defs>
        <path className="pile-front" d="M2 120 C8 112 20 109 33 111 C45 107 59 108 69 111 C81 108 93 112 98 120 Z" fill={`url(#pf${uid})`} />
        <path d="M14 113 C24 110 32 110 40 111.5" stroke="#fff" strokeWidth="1.2" fill="none" strokeLinecap="round" opacity=".9" />
      </motion.svg>
      <motion.svg {...drop(0.7)} viewBox="0 0 100 120" className="absolute inset-0 h-full w-full overflow-visible">
        <g transform={flip ? "translate(100 0) scale(-1 1)" : undefined}>
          <polygon points="57,108 58.5,112.5 71,104.5" fill="#f08a24" stroke="#c4651a" strokeWidth=".5" strokeLinejoin="round" />
          <circle cx="44" cy="114" r="2" fill="#2b2b38" />
          <circle cx="50.5" cy="116.2" r="1.7" fill="#2b2b38" />
          <circle cx="78" cy="115" r="1.5" fill="#2b2b38" />
        </g>
      </motion.svg>
    </div>
  );
}
