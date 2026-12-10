"use client";

import { useRef, useState } from "react";
import { motion } from "framer-motion";
import { Heart, HeartCrack, X, Crosshair, Loader2, KeyRound, Pencil, ZoomIn } from "lucide-react";
import type { Inventory, PublicSnowman, WeaponType } from "@/lib/types";
import { ITEM_INFO, MITTEN_HEAL, WEAPON_DAMAGE } from "@/lib/constants";
import { damageState } from "./SnowmanSprite";
import DamagedSnowman from "./DamagedSnowman";

interface Props {
  s: PublicSnowman;
  rank: number | null;
  inventory: Inventory;
  cooldownLeft: number;
  busy: boolean;
  onClose: () => void;
  /** วันนี้เรากดหัวใจให้ตัวนี้แล้ว (ปุ่มจะเป็น "ยกเลิกหัวใจ") */
  liked: boolean;
  onLike: () => void;
  onUnlike: () => void;
  onAttack: (w: WeaponType) => void;
  onRevive: (pin?: string) => Promise<boolean>;
  onShield: () => void;
  /** ใช้ถุงมือปั้นหิมะเติม HP ตุ๊กตาตัวเอง */
  onHeal: () => void;
  onRevenge: () => void;
  /** เปิดหน้าดูใกล้ๆ */
  onZoom: () => void;
  /** แก้ไขตุ๊กตาของตัวเอง */
  onEdit: () => void;
}

const REVIVE_TAPS = 3;

export default function SnowmanCard({
  s, rank, inventory, cooldownLeft, busy, onClose, liked, onLike, onUnlike, onAttack, onRevive, onShield, onHeal, onRevenge, onZoom, onEdit,
}: Props) {
  const state = damageState(s);
  const hpPct = Math.max(0, (s.hp / s.max_hp) * 100);
  const [taps, setTaps] = useState(0);
  const tapTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [pinOpen, setPinOpen] = useState(false);
  const [pin, setPin] = useState("");

  const tapRevive = async () => {
    const n = taps + 1;
    setTaps(n);
    if (tapTimer.current) clearTimeout(tapTimer.current);
    if (n >= REVIVE_TAPS) {
      const ok = await onRevive();
      if (!ok) setTaps(0);
      return;
    }
    // ต้องคลิกรัวๆ: ห่างเกิน 2.5 วินาทีเริ่มนับใหม่
    tapTimer.current = setTimeout(() => setTaps(0), 2500);
  };

  const weapons: { w: WeaponType; label: string; emoji: string; count?: number }[] = [
    { w: "snowball", label: "ปาบอลหิมะ", emoji: "❄️" },
    { w: "hairdryer", label: ITEM_INFO.hairdryer.label, emoji: ITEM_INFO.hairdryer.emoji, count: inventory.hairdryer },
    { w: "hot_water", label: ITEM_INFO.hot_water.label, emoji: ITEM_INFO.hot_water.emoji, count: inventory.hot_water },
  ];

  return (
    <motion.div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-[#0b1430]/45 p-3 sm:items-center"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
    >
      <motion.div
        initial={{ y: 40, rotate: -1.5 }}
        animate={{ y: 0, rotate: 0 }}
        exit={{ y: 40 }}
        className="frost relative mb-12 w-full max-w-sm overflow-hidden rounded-3xl sm:mb-0"
        onClick={(e) => e.stopPropagation()}
      >
        <button onClick={onClose} className="absolute right-3 top-3 z-10 rounded-full bg-white/70 p-1.5 hover:bg-white" aria-label="ปิด">
          <X size={18} />
        </button>

        <div className="flex gap-4 p-5 pb-3">
          <button
            type="button"
            onClick={onZoom}
            title="ดูใกล้ๆ"
            className="group relative flex h-36 w-30 shrink-0 items-end justify-center rounded-2xl bg-gradient-to-b from-sky-100 to-white transition hover:shadow-md"
          >
            <DamagedSnowman s={s} alt={s.snowman_name} />
            {rank && <span className="absolute -left-2 -top-2 text-2xl">{["👑", "🥈", "🥉"][rank - 1]}</span>}
            <span className="absolute bottom-1 right-1 flex items-center gap-0.5 rounded-full bg-[var(--ink)]/70 px-1.5 py-0.5 text-[10px] font-semibold text-white opacity-90 transition group-hover:opacity-100">
              <ZoomIn size={11} /> ดูใกล้ๆ
            </span>
          </button>
          <div className="min-w-0 flex-1 pr-6">
            <h3 className="truncate font-display text-xl text-[var(--ink)]">{s.snowman_name}</h3>
            <p className="truncate text-sm text-slate-600">
              โดย <b>{s.owner_name}</b> · {s.department} {s.is_mine && <span className="text-amber-600">(ของฉัน)</span>}
            </p>
            <div className="mt-2">
              <div className="flex justify-between text-xs font-semibold text-slate-600">
                <span>HP {s.hp}/{s.max_hp}</span>
                {s.has_shield && <span>🛡️ มีโล่</span>}
              </div>
              <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-slate-200">
                <div
                  className="h-full rounded-full transition-all"
                  style={{ width: `${hpPct}%`, background: hpPct > 50 ? "#3ee07f" : hpPct > 25 ? "#ffd447" : "#ff4d5e" }}
                />
              </div>
            </div>
            <div className="mt-2 flex gap-3 text-xs text-slate-600">
              <span>❤️ {s.likes_count}</span>
              <span>💥 ถล่ม {s.destroyed_count}</span>
              <span>🥊 โดน {s.times_melted}</span>
            </div>
          </div>
        </div>

        <blockquote className="mx-5 rounded-2xl bg-white/80 px-4 py-3 text-[15px] leading-relaxed text-[var(--ink)] shadow-sm">
          <span className="mr-1 text-lg">✨</span>
          {s.wish_message}
        </blockquote>

        <div className="space-y-2 p-5 pt-4">
          {state === "melted" && (
            <p className="rounded-xl bg-sky-50 px-3 py-2 text-center text-sm text-sky-900">
              💧 ละลายเป็นแอ่งน้ำ ถล่มยับโดย <b>{s.last_attacker_name ?? "ใครบางคน"}</b>
            </p>
          )}

          {s.is_mine ? (
            <>
              {state === "melted" ? (
                <button
                  onClick={tapRevive}
                  disabled={busy}
                  className="relative w-full overflow-hidden rounded-2xl bg-sky-500 py-3 font-display text-lg text-white shadow-lg transition active:scale-95"
                >
                  <span
                    className="absolute inset-y-0 left-0 bg-sky-300/60 transition-all"
                    style={{ width: `${(taps / REVIVE_TAPS) * 100}%` }}
                  />
                  <span className="relative">
                    {busy ? <Loader2 className="mx-auto animate-spin" /> : `👐 ปั้นหิมะรัวๆ! (${taps}/${REVIVE_TAPS})`}
                  </span>
                </button>
              ) : (
                <>
                  {inventory.mitten > 0 && s.hp < s.max_hp && (
                    <button onClick={onHeal} disabled={busy} className="btn-soft w-full justify-center py-2.5">
                      🧤 ปั้นหิมะเติม +{MITTEN_HEAL} HP (มี {inventory.mitten})
                    </button>
                  )}
                  {inventory.extra_shield > 0 && !s.has_shield && (
                    <button onClick={onShield} disabled={busy} className="btn-soft w-full justify-center py-2.5">
                      🛡️ ใช้โล่น้ำแข็งสำรอง (มี {inventory.extra_shield})
                    </button>
                  )}
                </>
              )}
              {s.revenge_target_id && (
                <button
                  onClick={onRevenge}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[var(--berry)] py-3 font-display text-lg text-white shadow-lg transition hover:brightness-110"
                >
                  <Crosshair size={20} /> เอาคืน! ({s.last_attacker_name})
                </button>
              )}
              <button onClick={onEdit} className="btn-soft w-full justify-center py-2.5">
                <Pencil size={15} /> แก้ไขตุ๊กตา (รูป / ชื่อ / คำอธิษฐาน)
              </button>
              {!s.revenge_target_id && state !== "melted" && (
                <p className="text-center text-xs text-slate-500">นี่ตุ๊กตาของคุณ ชวนเพื่อนมากดไลก์ขึ้นโพเดียมกัน!</p>
              )}
            </>
          ) : (
            <>
              {liked ? (
                <button
                  onClick={onUnlike}
                  disabled={busy}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-pink-300 bg-white py-2 font-display text-pink-500 shadow-sm transition hover:bg-pink-50 active:scale-95"
                >
                  <HeartCrack size={18} /> ยกเลิกหัวใจ
                  <span className="text-xs font-normal text-pink-400">(ส่งไปแล้ววันนี้)</span>
                </button>
              ) : (
                <button
                  onClick={onLike}
                  disabled={busy}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-pink-500 py-2.5 font-display text-white shadow transition hover:brightness-110 active:scale-95"
                >
                  <Heart size={18} fill="currentColor" /> ส่งหัวใจ
                </button>
              )}
              {state !== "melted" && (
                <div className="grid grid-cols-3 gap-1.5">
                  {weapons.map(({ w, label, emoji, count }) => {
                    const isSnow = w === "snowball";
                    const disabled = busy || (isSnow ? cooldownLeft > 0 : !count);
                    return (
                      <button
                        key={w}
                        onClick={() => onAttack(w)}
                        disabled={disabled}
                        className="flex flex-col items-center rounded-2xl bg-white/85 px-1 py-2 text-xs font-semibold text-[var(--ink)] shadow-sm transition hover:-translate-y-0.5 hover:bg-white disabled:translate-y-0 disabled:opacity-45"
                      >
                        <span className="text-2xl">{emoji}</span>
                        {label}
                        <span className="text-[10px] font-normal text-slate-500">
                          {isSnow ? (cooldownLeft > 0 ? `รอ ${cooldownLeft} วิ` : `-${WEAPON_DAMAGE[w]} HP`) : `มี ${count ?? 0} · -${WEAPON_DAMAGE[w]}`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
              {!pinOpen ? (
                <button onClick={() => setPinOpen(true)} className="w-full pt-1 text-center text-xs text-slate-500 hover:underline">
                  นี่ตุ๊กตาของฉันเอง (ใช้เครื่องอื่นอยู่) → ใส่ PIN
                </button>
              ) : (
                <form
                  className="flex gap-2"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (await onRevive(pin)) setPinOpen(false);
                  }}
                >
                  <input
                    className="field flex-1 tracking-[0.4em]"
                    inputMode="numeric"
                    placeholder="PIN 4 หลัก"
                    value={pin}
                    autoFocus
                    onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
                  />
                  <button disabled={pin.length !== 4 || busy} className="btn-soft px-3">
                    <KeyRound size={16} /> ยืนยัน
                  </button>
                </form>
              )}
            </>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}
