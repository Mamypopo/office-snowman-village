"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { TREE_LEVELS } from "@/lib/constants";

const LIGHTS: [number, number][] = [
  [150, 92], [128, 118], [172, 120], [112, 160], [150, 150], [190, 162],
  [96, 206], [132, 198], [170, 204], [206, 210], [82, 254], [118, 248],
  [156, 254], [196, 250], [226, 258], [70, 300], [108, 296], [150, 302], [192, 296], [232, 302],
];
const LIGHT_COLORS = ["#ff4d5e", "#ffd447", "#4db8ff", "#3ee07f", "#ff8ad8"];

export function treeLevel(count: number) {
  return {
    lights: count >= TREE_LEVELS.lights,
    star: count >= TREE_LEVELS.star,
    gifts: count >= TREE_LEVELS.gifts,
  };
}

export function nextMilestone(count: number) {
  const steps = [TREE_LEVELS.lights, TREE_LEVELS.star, TREE_LEVELS.gifts];
  const next = steps.find((s) => count < s);
  if (!next) return null;
  const label = next === TREE_LEVELS.lights ? "ไฟกระพริบ" : next === TREE_LEVELS.star ? "ดาวทองบนยอด" : "กองของขวัญ + รถไฟ";
  return { at: next, left: next - count, label };
}

const ChristmasTree3D = dynamic(() => import("./ChristmasTree3D"), { ssr: false });

function hasWebGL() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

/** ต้นคริสต์มาส 3D (three.js) ถ้าเครื่องไม่รองรับ WebGL ใช้ภาพ SVG แทน */
export default function ChristmasTree({ count, night, paused, zoom }: { count: number; night: boolean; paused?: boolean; zoom?: number }) {
  const [webgl, setWebgl] = useState(false);
  useEffect(() => setWebgl(hasWebGL()), []);
  if (!webgl) return <ChristmasTreeSvg count={count} night={night} />;
  return (
    <div className="relative" style={{ width: 300, height: 380 }}>
      <ChristmasTree3D count={count} night={night} paused={paused} zoom={zoom} />
    </div>
  );
}

function ChristmasTreeSvg({ count, night }: { count: number; night: boolean }) {
  const lv = treeLevel(count);
  const green = night ? ["#14513a", "#186043", "#1d6e4c"] : ["#1f7a4f", "#24895a", "#2c9a66"];

  return (
    <div className="relative" style={{ width: 300, height: 380 }}>
      <svg viewBox="0 0 300 380" className="absolute inset-0 h-full w-full overflow-visible">
        <defs>
          <filter id="treeGlow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="3" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <radialGradient id="starHalo">
            <stop offset="0" stopColor="#fff3b0" stopOpacity="0.9" />
            <stop offset="1" stopColor="#ffd447" stopOpacity="0" />
          </radialGradient>
        </defs>
        <ellipse cx="150" cy="352" rx="120" ry="18" fill="#000" opacity="0.12" />
        <rect x="134" y="318" width="32" height="40" rx="4" fill="#6b4428" />
        {/* ชั้นใบ */}
        <path d="M150 140 L 270 330 Q 150 350 30 330 Z" fill={green[0]} />
        <path d="M150 96 L 246 262 Q 150 280 54 262 Z" fill={green[1]} />
        <path d="M150 50 L 216 186 Q 150 202 84 186 Z" fill={green[2]} />
        {/* หิมะบนใบ */}
        <path d="M30 330 Q 60 316 90 330 Q 120 314 150 330 Q 180 314 210 330 Q 240 316 270 330 Q 150 350 30 330 Z" fill="#fff" opacity="0.92" />
        <path d="M54 262 Q 80 250 102 262 Q 126 248 150 262 Q 174 248 198 262 Q 220 250 246 262 Q 150 280 54 262 Z" fill="#fff" opacity="0.92" />
        <path d="M84 186 Q 102 176 118 186 Q 134 174 150 186 Q 166 174 182 186 Q 198 176 216 186 Q 150 202 84 186 Z" fill="#fff" opacity="0.92" />
        <path d="M150 50 L 132 88 Q 150 80 168 88 Z" fill="#fff" />
        {/* ลูกบอลประดับพื้นฐาน */}
        {[[104, 300, "#d62f43"], [198, 312, "#f4c152"], [126, 232, "#4db8ff"], [186, 240, "#d62f43"], [150, 170, "#f4c152"]].map(
          ([x, y, c], i) => (
            <g key={i}>
              <circle cx={x as number} cy={y as number} r="8" fill={c as string} />
              <circle cx={(x as number) - 3} cy={(y as number) - 3} r="2.5" fill="#fff" opacity="0.7" />
            </g>
          ),
        )}
        {/* สายรุ้ง */}
        <path d="M70 290 Q 150 320 236 280" stroke="#f4c152" strokeWidth="4" fill="none" opacity="0.85" />
        <path d="M92 224 Q 150 250 212 214" stroke="#f4c152" strokeWidth="4" fill="none" opacity="0.85" />

        {lv.lights &&
          LIGHTS.map(([x, y], i) => (
            <circle
              key={i}
              cx={x}
              cy={y}
              r="4.5"
              fill={LIGHT_COLORS[i % LIGHT_COLORS.length]}
              className="twinkle"
              style={{ animationDelay: `${(i % 6) * 0.25}s` }}
              filter="url(#treeGlow)"
            />
          ))}

        {lv.star ? (
          <g className="star-pulse" style={{ transformOrigin: "150px 40px" }}>
            <circle cx="150" cy="40" r="46" fill="url(#starHalo)" />
            <path
              d="M150 8 L 159 31 L 184 32 L 164 47 L 171 71 L 150 57 L 129 71 L 136 47 L 116 32 L 141 31 Z"
              fill="#ffd447"
              stroke="#e0a91a"
              strokeWidth="2"
              filter="url(#treeGlow)"
            />
          </g>
        ) : (
          <path d="M150 26 L 156 42 L 172 43 L 159 52 L 164 68 L 150 58 L 136 68 L 141 52 L 128 43 L 144 42 Z" fill="#c9cdd6" />
        )}

        {lv.gifts && (
          <g>
            <g transform="translate(40 318)">
              <rect width="44" height="34" rx="3" fill="#d62f43" />
              <rect x="18" width="8" height="34" fill="#f4c152" />
              <rect y="12" width="44" height="7" fill="#f4c152" />
            </g>
            <g transform="translate(206 324)">
              <rect width="52" height="28" rx="3" fill="#4db8ff" />
              <rect x="22" width="8" height="28" fill="#fff" />
            </g>
            <g transform="translate(176 336)">
              <rect width="30" height="22" rx="3" fill="#3ee07f" />
              <rect x="12" width="6" height="22" fill="#d62f43" />
            </g>
            <g transform="translate(86 334)">
              <rect width="34" height="24" rx="3" fill="#f4c152" />
              <rect x="14" width="6" height="24" fill="#d62f43" />
            </g>
          </g>
        )}
      </svg>

      {lv.gifts && (
        <div className="pointer-events-none absolute left-0 right-0" style={{ top: 300, height: 90 }}>
          <div className="train-track" />
          <div className="train">🚂🚃🚃</div>
        </div>
      )}
    </div>
  );
}
