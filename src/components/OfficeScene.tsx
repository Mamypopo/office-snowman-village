"use client";

import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";

/** สุ่มแบบกำหนด seed ได้ (ให้ภาพเหมือนเดิมทุกครั้ง) */
function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Pt = [number, number];
const pts = (a: Pt[]) => a.map((p) => p.join(",")).join(" ");
const LIGHT_COLORS = ["#ff4d5e", "#ffd447", "#3ee07f", "#4db8ff", "#ff8ad8"];

interface BlockProps {
  cx: number;
  top: number;
  u: number;
  W: number;
  D: number;
  H: number;
  night: boolean;
  seed: number;
  entrance?: boolean;
  sign?: string;
}

function IsoBlock({ cx, top, u, W, D, H, night, seed, entrance, sign }: BlockProps) {
  const P = (x: number, y: number, z: number): Pt => [cx + (x - y) * u * 0.866, top + (x + y) * u * 0.5 - z * u];
  const rand = rng(seed);

  const leftFace = [P(0, D, 0), P(W, D, 0), P(W, D, H), P(0, D, H)];
  const rightFace = [P(W, 0, 0), P(W, D, 0), P(W, D, H), P(W, 0, H)];
  const topFace = [P(0, 0, H), P(W, 0, H), P(W, D, H), P(0, D, H)];

  const cLeft = night ? "#4b5875" : "#d3dce8";
  const cRight = night ? "#384360" : "#adbccd";

  const windows: { poly: Pt[]; lit: boolean; side: "l" | "r" }[] = [];
  for (let z = 1.5; z + 0.7 < H - (sign ? 1.4 : 0.5); z += 1.15) {
    for (let a = 0.55; a + 0.85 < W - 0.3; a += 1.35) {
      if (entrance && z < 1.6 && a > W / 2 - 2.2 && a < W / 2 + 1.2) continue;
      windows.push({
        poly: [P(a, D, z), P(a + 0.85, D, z), P(a + 0.85, D, z + 0.7), P(a, D, z + 0.7)],
        lit: rand() > 0.28,
        side: "l",
      });
    }
    for (let b = 0.55; b + 0.85 < D - 0.3; b += 1.35) {
      windows.push({
        poly: [P(W, b, z), P(W, b + 0.85, z), P(W, b + 0.85, z + 0.7), P(W, b, z + 0.7)],
        lit: rand() > 0.35,
        side: "r",
      });
    }
  }

  // สายไฟประดับตามขอบหลังคา (ห้อยโค้งเล็กน้อย)
  const lights: { p: Pt; color: string; delay: number }[] = [];
  const addString = (from: [number, number], to: [number, number], n: number) => {
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const sag = Math.sin((t * n * Math.PI) % Math.PI) * 0.18;
      const [x, y] = [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t];
      lights.push({ p: P(x, y, H - 0.35 - sag), color: LIGHT_COLORS[i % LIGHT_COLORS.length], delay: (i % 7) * 0.22 });
    }
  };
  addString([0, D], [W, D], Math.round(W * 2.2));
  addString([W, D], [W, 0], Math.round(D * 2.2));

  // ปุยหิมะบนขอบหลังคา
  const lip: Pt[] = [];
  for (let i = 0; i <= W * 2; i++) lip.push(P((i / (W * 2)) * W, D, H));
  for (let i = 1; i <= D * 2; i++) lip.push(P(W, D - (i / (D * 2)) * D, H));

  const signAnchor = P(W / 2 - 4.7, D, H - 1.15);
  const doorL = P(W / 2 - 1.6, D, 0);

  return (
    <g>
      <polygon points={pts(leftFace)} fill={cLeft} />
      <polygon points={pts(rightFace)} fill={cRight} />
      {/* เส้นแบ่งชั้น */}
      {Array.from({ length: Math.floor(H / 1.15) }, (_, i) => {
        const z = 1.3 + i * 1.15;
        return (
          <g key={i} stroke={night ? "#3d4862" : "#bfcad8"} strokeWidth={1}>
            <line x1={P(0, D, z)[0]} y1={P(0, D, z)[1]} x2={P(W, D, z)[0]} y2={P(W, D, z)[1]} />
            <line x1={P(W, D, z)[0]} y1={P(W, D, z)[1]} x2={P(W, 0, z)[0]} y2={P(W, 0, z)[1]} />
          </g>
        );
      })}
      {windows.map((w, i) => {
        const fill = night
          ? w.lit
            ? w.side === "l" ? "#ffd57e" : "#f2bf62"
            : "#26304a"
          : w.side === "l" ? "url(#glassL)" : "url(#glassR)";
        return (
          <g key={i}>
            <polygon points={pts(w.poly)} fill={fill} filter={night && w.lit ? "url(#glow)" : undefined} />
            {/* หิมะเกาะขอบหน้าต่าง */}
            <line
              x1={w.poly[0][0]} y1={w.poly[0][1] + 1.5} x2={w.poly[1][0]} y2={w.poly[1][1] + 1.5}
              stroke="#fff" strokeWidth={2.2} strokeLinecap="round" opacity={0.95}
            />
          </g>
        );
      })}
      {entrance && (
        <g>
          <polygon
            points={pts([doorL, P(W / 2 + 0.6, D, 0), P(W / 2 + 0.6, D, 1.35), P(W / 2 - 1.6, D, 1.35)])}
            fill={night ? "#ffe2a3" : "#7fa8c9"}
            filter={night ? "url(#glow)" : undefined}
          />
          <line
            x1={P(W / 2 - 0.5, D, 0)[0]} y1={P(W / 2 - 0.5, D, 0)[1]}
            x2={P(W / 2 - 0.5, D, 1.35)[0]} y2={P(W / 2 - 0.5, D, 1.35)[1]}
            stroke={night ? "#c9a25d" : "#4f7593"} strokeWidth={2}
          />
          {/* กันสาด */}
          <polygon
            points={pts([P(W / 2 - 2, D, 1.45), P(W / 2 + 1, D, 1.45), P(W / 2 + 1, D + 0.9, 1.45), P(W / 2 - 2, D + 0.9, 1.45)])}
            fill="#c8283c"
          />
          <polygon
            points={pts([P(W / 2 - 2, D, 1.6), P(W / 2 + 1, D, 1.6), P(W / 2 + 1, D + 0.9, 1.6), P(W / 2 - 2, D + 0.9, 1.6)])}
            fill="#fff"
          />
          {/* พวงหรีด */}
          <circle cx={P(W / 2 - 0.5, D, 2.1)[0]} cy={P(W / 2 - 0.5, D, 2.1)[1]} r={u * 0.32} fill="none" stroke="#1f7a4c" strokeWidth={u * 0.18} />
          <circle cx={P(W / 2 - 0.5, D, 2.1)[0]} cy={P(W / 2 - 0.5, D, 2.1)[1] + u * 0.3} r={u * 0.1} fill="#d62f43" />
        </g>
      )}
      {sign && (
        <text
          transform={`matrix(0.866 0.5 0 1 ${signAnchor[0]} ${signAnchor[1]})`}
          fontSize={u * 0.46}
          fontWeight={800}
          letterSpacing={3}
          fill={night ? "#ffe9b5" : "#33415c"}
          filter={night ? "url(#glow)" : undefined}
          fontFamily="var(--font-mitr), sans-serif"
        >
          {sign}
        </text>
      )}
      {/* หลังคาหิมะ */}
      <polygon points={pts(topFace)} fill={night ? "#dfe8f5" : "#ffffff"} />
      <polygon points={pts([P(0, D, H), P(W, D, H), P(W, D, H - 0.28), P(0, D, H - 0.28)])} fill={night ? "#d4dfee" : "#f4f8fc"} />
      <polygon points={pts([P(W, D, H), P(W, 0, H), P(W, 0, H - 0.28), P(W, D, H - 0.28)])} fill={night ? "#c4d1e4" : "#e6eef7"} />
      {lip.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y + u * 0.3} r={u * (0.16 + ((i * 37) % 10) / 70)} fill={night ? "#d4dfee" : "#f8fbff"} />
      ))}
      {night &&
        lights.map((l, i) => (
          <circle
            key={i}
            cx={l.p[0]}
            cy={l.p[1]}
            r={u * 0.13}
            fill={l.color}
            className="twinkle"
            style={{ animationDelay: `${l.delay}s` }}
            filter="url(#glow)"
          />
        ))}
    </g>
  );
}

function Pine({ x, y, s, night }: { x: number; y: number; s: number; night: boolean }) {
  const g = night ? "#1d4a3a" : "#2e7a57";
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <rect x={-4} y={-6} width={8} height={14} fill="#6b4428" />
      <polygon points="0,-90 -30,-30 30,-30" fill={g} />
      <polygon points="0,-70 -38,-6 38,-6" fill={g} />
      <path d="M0,-90 L-14,-62 Q0,-56 14,-62 Z" fill="#fff" />
      <path d="M-30,-30 Q-12,-38 0,-32 Q12,-38 30,-30 L24,-38 Q0,-46 -24,-38 Z" fill="#fff" opacity={0.95} />
      <path d="M-38,-6 Q-18,-14 0,-8 Q18,-14 38,-6 L32,-14 Q0,-24 -32,-14 Z" fill="#fff" opacity={0.95} />
    </g>
  );
}

/** ฉาก 3D (three.js) โหลดเฉพาะฝั่ง client (ระหว่างโหลดมีหน้าโหลดของ Village บังไว้) */
const Office3D = dynamic(() => import("./Office3D"), { ssr: false, loading: () => null });

function hasWebGL() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

interface Props {
  /** หยุดเรนเดอร์ 3D ชั่วคราว (ตอนมีหน้าต่างเต็มจอบัง) */
  paused?: boolean;
  /** ระดับซูมลาน (ลด dpr ตาม เพื่อให้จำนวนพิกเซลที่ต้องวาดไม่บวม) */
  zoom?: number;
  night: boolean;
  /** โคนต้นคริสต์มาส เป็นสัดส่วนความสูงของโลก */
  treeAnchorY?: number;
  /** แจ้งว่าฉากหลังเป็น 3D เต็มจอ (true) หรือเป็นภาพแบนครึ่งบน (false) */
  onBackdrop?: (is3d: boolean) => void;
  /** ฉากหลังขึ้นจอพร้อมแล้ว (ใช้ปิดหน้าโหลด) */
  onReady?: () => void;
}

export default function OfficeScene({ night, treeAnchorY = 0.81, onBackdrop, onReady, paused, zoom = 1 }: Props) {
  const [photo, setPhoto] = useState<{ day: boolean; night: boolean }>({ day: false, night: false });
  const [webgl, setWebgl] = useState<boolean | null>(null);

  // ถ้ามีรูปเรนเดอร์ใน /public ให้ใช้รูปแทนฉาก 3D
  useEffect(() => {
    setWebgl(hasWebGL());
    (["day", "night"] as const).forEach((m) => {
      const img = new Image();
      img.onload = () => setPhoto((p) => ({ ...p, [m]: true }));
      img.src = `/office-${m}.png`;
    });
  }, []);

  const usePhoto = night ? photo.night : photo.day;
  const is3d = !usePhoto && !!webgl;
  useEffect(() => onBackdrop?.(is3d), [is3d, onBackdrop]);
  // ไม่มี WebGL / ใช้รูป → ไม่ต้องรอ 3D
  useEffect(() => {
    if (webgl === false || usePhoto) onReady?.();
  }, [webgl, usePhoto, onReady]);

  if (webgl === null) return null;
  if (is3d) return <Office3D night={night} treeAnchorY={treeAnchorY} paused={paused} zoom={zoom} onReady={onReady} />;

  // รูปถ่าย / SVG ใช้แค่ครึ่งบน (ลานด้านล่างเป็นพื้น CSS)
  return (
    <div className="absolute inset-x-0 top-0" style={{ height: "60%" }}>
      {usePhoto ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={night ? "/office-night.png" : "/office-day.png"}
          alt="ตึกบริษัท"
          className="absolute inset-0 h-full w-full object-cover object-bottom"
        />
      ) : (
        <OfficeSceneSvg night={night} />
      )}
    </div>
  );
}

/** ฉากสำรองแบบ SVG (ใช้ระหว่างโหลด หรือเมื่อเครื่องไม่รองรับ WebGL) */
function OfficeSceneSvg({ night }: { night: boolean }) {
  const stars = useMemo(() => {
    const r = rng(7);
    return Array.from({ length: 90 }, () => ({ x: r() * 1600, y: r() * 300, s: 0.6 + r() * 1.6, d: r() * 3 }));
  }, []);

  return (
    <svg viewBox="0 0 1600 520" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 h-full w-full">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          {night ? (
            <>
              <stop offset="0" stopColor="#060b22" />
              <stop offset="0.6" stopColor="#16244f" />
              <stop offset="1" stopColor="#2c4277" />
            </>
          ) : (
            <>
              <stop offset="0" stopColor="#8ec5ec" />
              <stop offset="0.7" stopColor="#cfe7f8" />
              <stop offset="1" stopColor="#eef7fd" />
            </>
          )}
        </linearGradient>
        <linearGradient id="glassL" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#d7ecfa" />
          <stop offset="0.5" stopColor="#8db7d6" />
          <stop offset="1" stopColor="#6e9cc0" />
        </linearGradient>
        <linearGradient id="glassR" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#a9c9e0" />
          <stop offset="1" stopColor="#5f87a8" />
        </linearGradient>
        <linearGradient id="ground" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={night ? "#a9b9d6" : "#f3f8fc"} />
          <stop offset="1" stopColor={night ? "#8a9cc0" : "#e3edf6"} />
        </linearGradient>
        <filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="2.4" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      <rect width="1600" height="520" fill="url(#sky)" />
      {night ? (
        <>
          {stars.map((s, i) => (
            <circle key={i} cx={s.x} cy={s.y} r={s.s} fill="#fff" className="twinkle-slow" style={{ animationDelay: `${s.d}s` }} />
          ))}
          <circle cx="1330" cy="80" r="34" fill="#fff6d8" filter="url(#glow)" />
          <circle cx="1344" cy="70" r="30" fill="#16244f" opacity="0.92" />
        </>
      ) : (
        <g fill="#fff" opacity="0.85">
          <ellipse cx="220" cy="90" rx="80" ry="22" />
          <ellipse cx="270" cy="76" rx="50" ry="22" />
          <ellipse cx="1290" cy="120" rx="95" ry="24" />
          <ellipse cx="1350" cy="104" rx="55" ry="22" />
          <ellipse cx="760" cy="40" rx="60" ry="14" opacity="0.6" />
        </g>
      )}

      {/* เนินหิมะไกลๆ */}
      <path d="M0 420 Q 200 360 420 410 T 860 400 T 1260 396 T 1600 400 V520 H0 Z" fill={night ? "#7f91b8" : "#e2eef8"} />

      {/* ตึกข้างๆ */}
      <IsoBlock cx={300} top={300} u={16} W={9} D={6} H={7} night={night} seed={3} />
      <IsoBlock cx={1260} top={290} u={16} W={8} D={7} H={8} night={night} seed={9} />

      {/* ตึกหลัก */}
      <IsoBlock cx={760} top={262} u={24} W={12} D={8} H={10} night={night} seed={21} entrance sign="SEMED LIVINGCARE" />

      <rect y="478" width="1600" height="42" fill="url(#ground)" />
      <Pine x={90} y={494} s={1.1} night={night} />
      <Pine x={170} y={500} s={0.8} night={night} />
      <Pine x={1470} y={496} s={1.15} night={night} />
      <Pine x={1540} y={502} s={0.85} night={night} />
      <Pine x={540} y={500} s={0.7} night={night} />
      <Pine x={1080} y={500} s={0.75} night={night} />
    </svg>
  );
}
