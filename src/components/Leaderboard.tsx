"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { X } from "lucide-react";
import type { PublicSnowman } from "@/lib/types";

/** คะแนนศึกแผนก: หัวใจ 1 + ทำลาย 3 + สมาชิก 5 ต่อคน */
const DEPT_SCORE = { like: 1, destroy: 3, member: 5 } as const;

interface DeptRow {
  name: string;
  members: number;
  likes: number;
  destroyed: number;
  score: number;
  mine: boolean;
}

function deptRanking(snowmen: PublicSnowman[]): DeptRow[] {
  const map = new Map<string, DeptRow>();
  for (const s of snowmen) {
    const name = (s.department || "").trim().replace(/\s+/g, " ") || "ไม่ระบุแผนก";
    const key = name.toLowerCase();
    const d = map.get(key) ?? { name, members: 0, likes: 0, destroyed: 0, score: 0, mine: false };
    d.members += 1;
    d.likes += s.likes_count;
    d.destroyed += s.destroyed_count;
    d.mine ||= s.is_mine;
    map.set(key, d);
  }
  const rows = [...map.values()];
  rows.forEach((d) => (d.score = d.likes * DEPT_SCORE.like + d.destroyed * DEPT_SCORE.destroy + d.members * DEPT_SCORE.member));
  return rows.sort((a, b) => b.score - a.score || b.members - a.members);
}

const TABS = [
  { key: "dept", title: "ศึกแผนก", emoji: "⚔️", unit: "แต้ม" },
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
  const [tab, setTab] = useState<(typeof TABS)[number]["key"]>("dept");
  const cfg = TABS.find((t) => t.key === tab)!;
  const stat = tab === "dept" ? null : tab;
  const rows = stat
    ? [...snowmen]
        .filter((s) => s[stat] > 0)
        .sort((a, b) => b[stat] - a[stat] || a.created_at.localeCompare(b.created_at))
        .slice(0, 10)
    : [];
  const depts = tab === "dept" ? deptRanking(snowmen) : [];

  return (
    <motion.div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-[#0b1430]/65 p-4"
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
        <div className="grid grid-cols-4 gap-1.5 p-4 pb-2">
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
        {tab === "dept" && (
          <ol className="max-h-[55vh] space-y-1.5 overflow-y-auto px-4 pb-5">
            <li className="px-1 pb-1 text-center text-[11px] text-slate-500">
              แต้ม = ❤️ หัวใจ ×{DEPT_SCORE.like} + 💥 ทำลาย ×{DEPT_SCORE.destroy} + ☃️ สมาชิก ×{DEPT_SCORE.member} · ชวนเพื่อนแผนกมาปั้นเยอะๆ!
            </li>
            {depts.length === 0 && <li className="py-8 text-center text-sm text-slate-500">ยังไม่มีแผนกไหนลงสนาม</li>}
            {depts.map((d, i) => (
              <li
                key={d.name}
                className={`flex items-center gap-3 rounded-2xl px-3 py-2.5 ${d.mine ? "bg-amber-50 ring-2 ring-amber-300" : "bg-white/75"}`}
              >
                <span className="w-7 text-center font-display text-lg text-slate-500">{i < 3 ? ["🥇", "🥈", "🥉"][i] : i + 1}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold text-[var(--ink)]">
                    {d.name} {d.mine && <span className="text-xs text-amber-600">⭐ แผนกเรา</span>}
                  </span>
                  <span className="block text-xs text-slate-500">
                    ☃️ {d.members} คน · ❤️ {d.likes} · 💥 {d.destroyed}
                  </span>
                </span>
                <span className="font-display text-[var(--berry)]">
                  {d.score} <span className="font-sans text-xs text-slate-500">แต้ม</span>
                </span>
              </li>
            ))}
          </ol>
        )}
        <ol className={`max-h-[55vh] space-y-1.5 overflow-y-auto px-4 pb-5 ${tab === "dept" ? "hidden" : ""}`}>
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
                  {stat ? s[stat] : 0} <span className="text-xs font-sans text-slate-500">{cfg.unit}</span>
                </span>
              </button>
            </li>
          ))}
        </ol>
      </motion.div>
    </motion.div>
  );
}
