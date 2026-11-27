"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { X } from "lucide-react";
import type { PublicSnowman } from "@/lib/types";

const TABS = [
  { key: "likes_count", title: "ขวัญใจมหาชน", emoji: "❤️", unit: "ไลก์" },
  { key: "destroyed_count", title: "จอมทำลายล้าง", emoji: "💥", unit: "ตัว" },
  { key: "times_melted", title: "กระสอบทรายประจำออฟฟิศ", emoji: "🥊", unit: "ครั้ง" },
] as const;

export default function Leaderboard({
  snowmen,
  onClose,
  onPick,
}: {
  snowmen: PublicSnowman[];
  onClose: () => void;
  onPick: (id: string) => void;
}) {
  const [tab, setTab] = useState<(typeof TABS)[number]["key"]>("likes_count");
  const cfg = TABS.find((t) => t.key === tab)!;
  const rows = [...snowmen]
    .filter((s) => s[tab] > 0)
    .sort((a, b) => b[tab] - a[tab] || a.created_at.localeCompare(b.created_at))
    .slice(0, 10);

  return (
    <motion.div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-[#0b1430]/60 p-4 backdrop-blur-sm"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
    >
      <motion.div
        initial={{ y: 24 }}
        animate={{ y: 0 }}
        className="frost w-full max-w-md overflow-hidden rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 pt-4">
          <h2 className="font-display text-xl text-[var(--ink)]">🏆 ตารางจัดอันดับ</h2>
          <button onClick={onClose} className="rounded-full p-1.5 hover:bg-white/70" aria-label="ปิด">
            <X size={20} />
          </button>
        </div>
        <div className="grid grid-cols-3 gap-1.5 p-4 pb-2">
          {TABS.map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`rounded-2xl px-2 py-2 text-xs font-semibold leading-tight transition ${
                tab === t.key ? "bg-[var(--berry)] text-white shadow" : "bg-white/70 text-slate-700 hover:bg-white"
              }`}
            >
              <div className="text-lg">{t.emoji}</div>
              {t.title}
            </button>
          ))}
        </div>
        <ol className="max-h-[55vh] space-y-1.5 overflow-y-auto px-4 pb-5">
          {rows.length === 0 && <li className="py-8 text-center text-sm text-slate-500">ยังไม่มีใครติดอันดับ เป็นคนแรกสิ!</li>}
          {rows.map((s, i) => (
            <li key={s.id}>
              <button
                onClick={() => onPick(s.id)}
                className="flex w-full items-center gap-3 rounded-2xl bg-white/75 px-3 py-2 text-left transition hover:bg-white"
              >
                <span className="w-7 text-center font-display text-lg text-slate-500">
                  {i < 3 ? ["🥇", "🥈", "🥉"][i] : i + 1}
                </span>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={s.image_url} alt="" className="h-11 w-9 object-contain" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold text-[var(--ink)]">
                    {s.owner_name} {s.is_mine && "⭐"}
                  </span>
                  <span className="block truncate text-xs text-slate-500">
                    {s.snowman_name} · {s.department}
                  </span>
                </span>
                <span className="font-display text-[var(--berry)]">
                  {s[tab]} <span className="text-xs font-sans text-slate-500">{cfg.unit}</span>
                </span>
              </button>
            </li>
          ))}
        </ol>
      </motion.div>
    </motion.div>
  );
}
