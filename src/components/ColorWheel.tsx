"use client";

import { useEffect, useRef, useState } from "react";

/** วงล้อสี HSV: มุม = เฉดสี, ระยะจากกลาง = ความสด, แถบล่าง = ความสว่าง */

function hsvToHex(h: number, s: number, v: number) {
  const f = (n: number) => {
    const k = (n + h / 60) % 6;
    return v - v * s * Math.max(0, Math.min(k, 4 - k, 1));
  };
  return "#" + [f(5), f(3), f(1)].map((x) => Math.round(x * 255).toString(16).padStart(2, "0")).join("");
}

function hexToHsv(hex: string) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return { h: 0, s: 0, v: 0 };
  const n = parseInt(m[1], 16);
  const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), d = max - Math.min(r, g, b);
  let h = 0;
  if (d) h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: (h * 60 + 360) % 360, s: max ? d / max : 0, v: max };
}

export default function ColorWheel({ value, onChange, size = 168 }: { value: string; onChange: (hex: string) => void; size?: number }) {
  const [hsv, setHsv] = useState(() => hexToHsv(value));
  const wheel = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);

  // สีเปลี่ยนจากข้างนอก (เช่นกดสีสำเร็จรูป) → ขยับหมุดตาม
  useEffect(() => {
    if (hsvToHex(hsv.h, hsv.s, hsv.v) !== value.toLowerCase()) setHsv(hexToHsv(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const commit = (n: typeof hsv) => {
    setHsv(n);
    onChange(hsvToHex(n.h, n.s, n.v));
  };

  const pick = (e: { clientX: number; clientY: number }) => {
    const r = wheel.current!.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2);
    const dy = e.clientY - (r.top + r.height / 2);
    const h = ((Math.atan2(dy, dx) * 180) / Math.PI + 90 + 360) % 360;
    const s = Math.min(1, Math.hypot(dx, dy) / (r.width / 2));
    // หยิบจากวงล้อ ถ้ายังมืดเกือบดำให้สว่างขึ้นเอง จะได้เห็นสีที่จิ้มจริง
    commit({ h, s, v: hsv.v < 0.25 ? 1 : hsv.v });
  };

  const rad = ((hsv.h - 90) * Math.PI) / 180;
  const dotX = 50 + Math.cos(rad) * hsv.s * 50;
  const dotY = 50 + Math.sin(rad) * hsv.s * 50;
  const hex = hsvToHex(hsv.h, hsv.s, hsv.v);

  return (
    <div className="flex flex-col items-center gap-2">
      <div
        ref={wheel}
        role="slider"
        aria-label="วงล้อสี"
        aria-valuetext={hex}
        className="relative cursor-crosshair touch-none rounded-full shadow-inner"
        style={{
          width: size,
          height: size,
          background:
            "radial-gradient(circle closest-side, #fff, rgba(255,255,255,0) 100%), conic-gradient(#f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00)",
        }}
        onPointerDown={(e) => {
          e.preventDefault();
          (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
          dragging.current = true;
          pick(e);
        }}
        onPointerMove={(e) => dragging.current && pick(e)}
        onPointerUp={() => (dragging.current = false)}
        onPointerCancel={() => (dragging.current = false)}
      >
        {/* ความมืดตามแถบความสว่าง */}
        <div className="pointer-events-none absolute inset-0 rounded-full bg-black" style={{ opacity: 1 - hsv.v }} />
        <div
          className="pointer-events-none absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_1px_rgba(0,0,0,.4)]"
          style={{ left: `${dotX}%`, top: `${dotY}%`, background: hex }}
        />
      </div>
      <label className="flex w-full items-center gap-2 text-[11px] text-slate-600">
        สว่าง
        <input
          type="range"
          min={0}
          max={100}
          value={Math.round(hsv.v * 100)}
          onChange={(e) => commit({ ...hsv, v: +e.target.value / 100 })}
          className="flex-1"
          style={{ accentColor: hsvToHex(hsv.h, hsv.s, 1) }}
        />
        <span className="h-5 w-5 shrink-0 rounded-full border border-slate-300" style={{ background: hex }} />
      </label>
    </div>
  );
}
