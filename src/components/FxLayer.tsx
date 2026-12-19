"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";

type Pt = { x: number; y: number };
type Projectile = { key: number; emoji: string; from: Pt; to: Pt };
type Burst = { key: number; x: number; y: number; emoji: string; big?: boolean };
type Float = { key: number; x: number; y: number; text: string; hot?: boolean };

type Sink = {
  p: React.Dispatch<React.SetStateAction<Projectile[]>>;
  b: React.Dispatch<React.SetStateAction<Burst[]>>;
  f: React.Dispatch<React.SetStateAction<Float[]>>;
};
let sink: Sink | null = null;
let seq = 0;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * เอฟเฟกต์ลอยบนจอ (ของพุ่ง / ระเบิด / ตัวเลขดาเมจ) แยกเป็นชั้นของตัวเอง
 * → เพิ่ม/ลบเอฟเฟกต์ไม่ทำให้ทั้งหน้าหมู่บ้าน (ตุ๊กตาทุกตัว) เรนเดอร์ใหม่ ช่วงบอสคนรุมตีจะไม่แลค
 */
export const fx = {
  /** ของพุ่งจาก from ไป to (โค้งขึ้น) รอจนถึงเป้า */
  async fly(from: Pt, to: Pt, emoji: string) {
    const key = ++seq;
    sink?.p((l) => [...l.slice(-15), { key, emoji, from, to }]);
    await wait(650);
    sink?.p((l) => l.filter((x) => x.key !== key));
  },
  burst(x: number, y: number, emoji: string, big = false, ms = 650) {
    const key = ++seq;
    sink?.b((l) => [...l.slice(-15), { key, x, y, emoji, big }]);
    setTimeout(() => sink?.b((l) => l.filter((q) => q.key !== key)), ms);
  },
  float(x: number, y: number, text: string, hot = false) {
    const key = ++seq;
    sink?.f((l) => [...l.slice(-12), { key, x: x + (Math.random() - 0.5) * 60, y, text, hot }]);
    setTimeout(() => sink?.f((l) => l.filter((q) => q.key !== key)), 1400);
  },
};

export default function FxLayer() {
  const [projectiles, setP] = useState<Projectile[]>([]);
  const [bursts, setB] = useState<Burst[]>([]);
  const [floats, setF] = useState<Float[]>([]);
  useEffect(() => {
    sink = { p: setP, b: setB, f: setF };
    return () => {
      sink = null;
    };
  }, []);

  return (
    <>
      {projectiles.map((p) => {
        const peak = Math.min(p.from.y, p.to.y) - 160;
        return (
          <motion.div
            key={p.key}
            className="pointer-events-none fixed left-0 top-0 z-[75] text-4xl"
            initial={{ x: p.from.x - 20, y: p.from.y - 20, scale: 0.5, rotate: 0 }}
            animate={{
              x: [p.from.x - 20, (p.from.x + p.to.x) / 2 - 20, p.to.x - 20],
              y: [p.from.y - 20, peak, p.to.y - 20],
              scale: [0.5, 1.25, 1],
              rotate: p.emoji === "🚀" ? 0 : 540,
            }}
            transition={{ duration: 0.65, ease: "easeIn" }}
          >
            {p.emoji === "⚪" ? <span className="snowball" /> : p.emoji}
          </motion.div>
        );
      })}
      {bursts.map((b) => (
        <motion.div
          key={b.key}
          className={`pointer-events-none fixed left-0 top-0 z-[76] ${b.big ? "text-8xl" : "text-5xl"}`}
          initial={{ x: b.x - (b.big ? 48 : 24), y: b.y - (b.big ? 48 : 24), scale: 0.3, opacity: 1 }}
          animate={{ scale: b.big ? 3 : 1.6, opacity: 0 }}
          transition={{ duration: b.big ? 0.85 : 0.55 }}
        >
          {b.emoji}
        </motion.div>
      ))}
      {floats.map((f) => (
        <motion.div
          key={f.key}
          className={`pointer-events-none fixed left-0 top-0 z-[77] whitespace-nowrap font-display ${f.hot ? "text-2xl text-pink-600" : "text-lg text-[var(--berry)]"} [text-shadow:0_1px_0_#fff,0_0_8px_#fff]`}
          initial={{ x: f.x, y: f.y, opacity: 0, scale: 0.6 }}
          animate={{ y: f.y - 70, opacity: [0, 1, 1, 0], scale: 1 }}
          transition={{ duration: 1.3, ease: "easeOut" }}
          style={{ translateX: "-50%" }}
        >
          {f.text}
        </motion.div>
      ))}
    </>
  );
}
