"use client";

import { memo, useEffect, useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { BOSS, bossBaseDamage, buttWindow, type BossWeapon } from "@/lib/boss";
import { ITEM_INFO } from "@/lib/constants";
import type { BossEvent, Inventory } from "@/lib/types";

const WEAPONS: { w: Exclude<BossWeapon, "chicken">; emoji: string; label: string }[] = [
  { w: "snowball", emoji: "⚪", label: "ปาหิมะ" },
  { w: "hairdryer", emoji: "💨", label: "ไดร์" },
  { w: "hot_water", emoji: "♨️", label: "น้ำร้อน" },
  { w: "fire", emoji: "🔥", label: "คบเพลิง" },
  { w: "rocket", emoji: "🚀", label: "จรวด" },
];

const mmss = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
};

/** แผงบอสไอเนสร่างยักษ์: เลือด · ก้นโผล่ / ไก่ / รุมยำ / คลั่ง · ตารางคนตีแรงสุด · ปุ่มตี */
function BossPanel({
  boss,
  clockOffset,
  inventory,
  myTotal,
  cooldownUntil,
  busy,
  blocked,
  onAttack,
}: {
  boss: BossEvent;
  /** นาฬิกาเซิร์ฟเวอร์ - นาฬิกาเครื่องนี้ (ms) */
  clockOffset: number;
  inventory: Inventory;
  myTotal: number;
  /** ปาก้อนหิมะใส่บอสได้อีกครั้งเมื่อ (เวลาเครื่องนี้) */
  cooldownUntil: number;
  busy: boolean;
  /** ตีไม่ได้เพราะอะไร (ไม่มีตุ๊กตา / ละลาย) */
  blocked: string | null;
  onAttack: (w: BossWeapon) => void;
}) {
  const [open, setOpen] = useState(true);
  const active = boss.phase === "active";
  // นาฬิกาของแผงเอง: เดินทุกครึ่งวินาทีเฉพาะแผงนี้ (ไม่ลากทั้งหน้าหมู่บ้านให้เรนเดอร์ตาม)
  const [tick, setTick] = useState(() => Date.now());
  const ticking = active || cooldownUntil > tick;
  useEffect(() => {
    if (!ticking) return;
    const id = setInterval(() => setTick(Date.now()), 500);
    return () => clearInterval(id);
  }, [ticking]);
  const now = tick + clockOffset;
  const cooldownLeft = Math.max(0, Math.ceil((cooldownUntil - tick) / 1000));
  const pct = Math.max(0, Math.min(100, (boss.hp / boss.max_hp) * 100));
  const butt = buttWindow(boss.started_at, now);
  const chicken = boss.chicken && boss.chicken.until > now ? boss.chicken : null;
  const combo = (boss.combo ?? 0) >= BOSS.combo.people ? boss.combo! : 0;
  const medals = ["🥇", "🥈", "🥉", "4.", "5."];

  return (
    <div className="frost fixed left-1/2 top-[68px] z-[64] w-[min(96vw,540px)] -translate-x-1/2 rounded-2xl px-3 py-2 shadow-xl sm:top-[74px]">
      <div className="flex items-center gap-2">
        <span className={`text-2xl ${active ? "boss-bob" : ""}`}>🐕‍🦺</span>
        <div className="min-w-0 flex-1 leading-tight">
          <p className="truncate font-display text-[var(--ink)]">
            {active ? "ไอเนสร่างยักษ์บุกลาน!" : boss.phase === "won" ? "🏆 ปราบไอเนสร่างยักษ์สำเร็จ!" : "ไอเนสร่างยักษ์หนีไปแล้ว…"}
          </p>
          <p className="truncate text-[11px] text-slate-600">
            {active
              ? `ช่วยกันตี! หนีไปใน ${mmss(boss.ends_at - now)} · ของรางวัลแบ่งตามดาเมจ (ต้องตี ≥${(boss.max_hp * BOSS.rewardMinShare).toLocaleString()})`
              : boss.phase === "won"
                ? `ตีตัวสุดท้าย: ${boss.last_hit ?? "-"}${boss.champion ? ` · ผู้ปราบไอเนส 🏅 ${boss.champion.name}` : ""}`
                : "ฉี่ใส่ตุ๊กตาไป 5 ตัว รอบหน้าช่วยกันใหม่นะ"}
          </p>
        </div>
        {myTotal > 0 && (
          <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800" title="ดาเมจของคุณรอบนี้">
            คุณ {myTotal.toLocaleString()}
          </span>
        )}
        <button onClick={() => setOpen((o) => !o)} className="shrink-0 rounded-lg p-1 text-slate-500 hover:bg-white/60" aria-label={open ? "ย่อ" : "ขยาย"}>
          {open ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
        </button>
      </div>

      {/* เลือดบอส */}
      <div className="relative mt-1.5 h-4 overflow-hidden rounded-full bg-slate-900/20">
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{ width: `${pct}%`, background: boss.raged ? "linear-gradient(90deg,#ff4d5e,#ff9a3c)" : "linear-gradient(90deg,#8b5cf6,#ec4899)" }}
        />
        <span className="absolute inset-0 text-center text-[10px] font-bold leading-4 text-white [text-shadow:0_1px_2px_#0008]">
          {boss.hp.toLocaleString()} / {boss.max_hp.toLocaleString()}
        </span>
      </div>

      {open && (
        <>
          {active && (
            <div className="mt-1.5 flex flex-wrap gap-1 text-[11px] font-semibold">
              {butt.active ? (
                <span className="boss-pulse rounded-full bg-pink-500 px-2 py-0.5 text-white">🍑 ก้นโผล่! ตีเลย ×3 · {mmss(butt.endsAt - now)}</span>
              ) : (
                <span className="rounded-full bg-white/70 px-2 py-0.5 text-slate-600">🍑 ก้นโผล่อีก {mmss(butt.nextAt - now)}</span>
              )}
              {chicken && (
                <span className="rounded-full bg-orange-400 px-2 py-0.5 text-white">
                  🍗 {chicken.by} ล่อไก่ ×2 · {mmss(chicken.until - now)}
                </span>
              )}
              {combo > 0 && <span className="rounded-full bg-sky-500 px-2 py-0.5 text-white">👊 รุมยำ {combo} คน ×1.5</span>}
              {boss.raged && <span className="rounded-full bg-red-500 px-2 py-0.5 text-white">😡 คลั่งแล้ว!</span>}
            </div>
          )}

          {boss.top.length > 0 && (
            <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-slate-700">
              {boss.top.slice(0, 5).map((t, i) => (
                <span key={i} className="whitespace-nowrap">
                  {medals[i]} <b>{t.name}</b> {t.dmg.toLocaleString()}
                </span>
              ))}
            </div>
          )}

          {active &&
            (blocked ? (
              <p className="mt-2 rounded-xl bg-amber-50 px-3 py-1.5 text-center text-xs text-amber-800">{blocked}</p>
            ) : (
              <div className="mt-2 grid grid-cols-6 gap-1">
                {WEAPONS.map(({ w, emoji, label }) => {
                  const isSnow = w === "snowball";
                  const count = isSnow ? Infinity : inventory[w];
                  const off = busy || (isSnow ? cooldownLeft > 0 : !count);
                  return (
                    <button
                      key={w}
                      disabled={off}
                      onClick={() => onAttack(w)}
                      className={`flex flex-col items-center rounded-xl px-1 py-1 text-[11px] font-semibold transition ${
                        off ? "bg-white/40 text-slate-400" : butt.active ? "bg-pink-500 text-white shadow hover:brightness-110" : "bg-white/80 text-[var(--ink)] shadow hover:bg-white"
                      }`}
                      title={`${label} -${bossBaseDamage(w)}`}
                    >
                      <span className="text-lg leading-6">{emoji}</span>
                      <span className="leading-3">{isSnow ? (cooldownLeft > 0 ? `${cooldownLeft} วิ` : label) : `×${count}`}</span>
                    </button>
                  );
                })}
                <button
                  disabled={busy || !inventory.chicken || !!chicken}
                  onClick={() => onAttack("chicken")}
                  className={`flex flex-col items-center rounded-xl px-1 py-1 text-[11px] font-semibold transition ${
                    busy || !inventory.chicken || chicken ? "bg-white/40 text-slate-400" : "bg-orange-400 text-white shadow hover:brightness-110"
                  }`}
                  title={ITEM_INFO.chicken.desc}
                >
                  <span className="text-lg leading-6">🍗</span>
                  <span className="leading-3">ล่อ ×{inventory.chicken}</span>
                </button>
              </div>
            ))}
        </>
      )}
    </div>
  );
}

export default memo(BossPanel);
