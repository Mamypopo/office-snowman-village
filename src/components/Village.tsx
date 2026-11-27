"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Moon, Sun, Trophy, Plus, UserRound, Loader2 } from "lucide-react";
import OfficeScene from "./OfficeScene";
import ChristmasTree, { nextMilestone } from "./ChristmasTree";
import Snowfall from "./Snowfall";
import Santa from "./Santa";
import Ticker from "./Ticker";
import SnowmanSprite, { type HitFx } from "./SnowmanSprite";
import SnowmanCard from "./SnowmanCard";
import SnowmanStudio from "./SnowmanStudio";
import Leaderboard from "./Leaderboard";
import IdentityModal from "./IdentityModal";
import { api, ApiError, loadIdentity, loadNight, saveIdentity, saveNight, uuidv4 } from "@/lib/client";
import { EMPTY_INVENTORY, ITEM_INFO, POLL_INTERVAL_MS } from "@/lib/constants";
import type { Identity, Inventory, PublicSnowman, SantaItem, VillageResponse, WeaponType } from "@/lib/types";

const INV_KEY = "osv_inventory";
const WEAPON_EMOJI: Record<WeaponType, string> = { snowball: "⚪", hairdryer: "💨", hot_water: "♨️" };

interface Toast {
  key: number;
  text: string;
  tone: "ok" | "warn" | "boom";
}
interface Projectile {
  key: number;
  emoji: string;
  from: { x: number; y: number };
  to: { x: number; y: number };
}
type AttackResp = {
  result: "HIT" | "MELTED" | "SHIELD_BROKEN";
  hp: number;
  max_hp: number;
  damage: number;
  cooldown: number;
  owner_name: string;
};

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export default function Village() {
  const [identity, setIdentity] = useState<Identity | null>(null);
  const [identityDraft, setIdentityDraft] = useState<(Partial<Identity> & { uuid: string }) | null>(null);
  const [data, setData] = useState<VillageResponse | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [night, setNight] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [studioOpen, setStudioOpen] = useState(false);
  const [boardOpen, setBoardOpen] = useState(false);
  const [toast, setToast] = useState<Toast | null>(null);
  const [cooldownUntil, setCooldownUntil] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [busy, setBusy] = useState(false);
  const [hits, setHits] = useState<Record<string, HitFx>>({});
  const [highlight, setHighlight] = useState<string | null>(null);
  const [projectiles, setProjectiles] = useState<Projectile[]>([]);
  const [bursts, setBursts] = useState<{ key: number; x: number; y: number; emoji: string }[]>([]);
  const [santaTrigger, setSantaTrigger] = useState(0);
  const [yardScale, setYardScale] = useState(1);

  const worldRef = useRef<HTMLDivElement>(null);
  const yardRef = useRef<HTMLDivElement>(null);
  const identityRef = useRef<Identity | null>(null);
  identityRef.current = identity;
  const prevCount = useRef<number | null>(null);
  const scrollToMineNext = useRef(false);

  // ---------- เริ่มต้น: ตัวตน + โหมดกลางวัน/กลางคืน ----------
  useEffect(() => {
    setNight(loadNight());
    const qs = new URLSearchParams(window.location.search);
    const qName = qs.get("name")?.trim().slice(0, 40);
    const qDept = qs.get("dept")?.trim().slice(0, 40);
    const stored = loadIdentity();
    if (stored) {
      // มาจากลิงก์ HIS พร้อมชื่อใหม่ → อัปเดตชื่อ/แผนก แต่คง uuid เดิม
      const next = { ...stored, name: qName || stored.name, dept: qDept || stored.dept };
      saveIdentity(next);
      setIdentity(next);
    } else if (qName && qDept) {
      const next = { uuid: uuidv4(), name: qName, dept: qDept };
      saveIdentity(next);
      setIdentity(next);
    } else {
      setIdentityDraft({ uuid: uuidv4(), name: qName, dept: qDept });
    }
  }, []);

  const showToast = useCallback((text: string, tone: Toast["tone"] = "ok") => {
    setToast({ key: Date.now(), text, tone });
  }, []);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3400);
    return () => clearTimeout(t);
  }, [toast]);

  // ---------- ดึงข้อมูลหมู่บ้าน (Polling ทุก 8 วินาที) ----------
  const refresh = useCallback(async () => {
    const me = identityRef.current?.uuid ?? "";
    try {
      const res = await api<VillageResponse>(`/api/village?player=${encodeURIComponent(me)}`);
      setData(res);
      setLoadError(null);
      localStorage.setItem(INV_KEY, JSON.stringify(res.inventory));
      const count = res.snowmen.length;
      if (prevCount.current !== null && count > prevCount.current) setSantaTrigger((t) => t + 1);
      prevCount.current = count;
    } catch (e) {
      setLoadError(e instanceof ApiError ? e.message : "เชื่อมต่อเซิร์ฟเวอร์ไม่ได้");
    }
  }, []);

  useEffect(() => {
    if (!identity) return;
    void refresh();
    const id = setInterval(() => {
      if (!document.hidden) void refresh();
    }, POLL_INTERVAL_MS);
    return () => clearInterval(id);
  }, [identity, refresh]);

  // นาฬิกาสำหรับนับถอยหลังคูลดาวน์
  useEffect(() => {
    if (cooldownUntil <= Date.now()) return;
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, [cooldownUntil]);
  const cooldownLeft = Math.max(0, Math.ceil((cooldownUntil - now) / 1000));

  // ปรับขนาดลานตามความสูงจอ
  useEffect(() => {
    const el = yardRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      setYardScale(Math.min(1.25, Math.max(0.55, entry.contentRect.height / 430)));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const snowmen = useMemo(() => data?.snowmen ?? [], [data]);
  const inventory: Inventory = useMemo(() => {
    if (data) return data.inventory;
    if (typeof window === "undefined") return EMPTY_INVENTORY;
    try {
      return { ...EMPTY_INVENTORY, ...JSON.parse(localStorage.getItem(INV_KEY) ?? "{}") };
    } catch {
      return EMPTY_INVENTORY;
    }
  }, [data]);
  const top3 = useMemo(
    () =>
      [...snowmen]
        .filter((s) => s.likes_count > 0)
        .sort((a, b) => b.likes_count - a.likes_count || a.created_at.localeCompare(b.created_at))
        .slice(0, 3),
    [snowmen],
  );
  const top3Ids = useMemo(() => new Set(top3.map((s) => s.id)), [top3]);
  const mine = snowmen.find((s) => s.is_mine) ?? null;
  const selected = snowmen.find((s) => s.id === selectedId) ?? null;
  const milestone = nextMilestone(snowmen.length);

  // ---------- กล้อง ----------
  const scrollToSnowman = useCallback((id: string) => {
    const el = document.querySelector<HTMLElement>(`[data-snowman-id="${id}"]`);
    const box = worldRef.current;
    if (!el || !box) return false;
    const r = el.getBoundingClientRect();
    box.scrollTo({ left: box.scrollLeft + r.left + r.width / 2 - box.clientWidth / 2, behavior: "smooth" });
    return true;
  }, []);

  useEffect(() => {
    if (scrollToMineNext.current && mine) {
      scrollToMineNext.current = false;
      setTimeout(() => {
        scrollToSnowman(mine.id);
        setHighlight(mine.id);
        setTimeout(() => setHighlight(null), 4000);
      }, 300);
    }
  }, [mine, scrollToSnowman]);

  // เริ่มที่กลางลาน (ต้นคริสต์มาส)
  useEffect(() => {
    const box = worldRef.current;
    if (box) box.scrollLeft = (box.scrollWidth - box.clientWidth) / 2;
  }, []);

  // ---------- แอนิเมชันอาวุธ ----------
  const fly = async (targetId: string, emoji: string) => {
    const el = document.querySelector<HTMLElement>(`[data-snowman-id="${targetId}"]`);
    if (!el) return;
    let r = el.getBoundingClientRect();
    if (r.right < 0 || r.left > window.innerWidth) {
      scrollToSnowman(targetId);
      await wait(550);
      r = el.getBoundingClientRect();
    }
    const to = { x: r.left + r.width / 2, y: r.top + r.height * 0.45 };
    const from = { x: window.innerWidth / 2 + (Math.random() - 0.5) * 120, y: window.innerHeight - 70 };
    const key = Date.now();
    setProjectiles((p) => [...p, { key, emoji, from, to }]);
    await wait(650);
    setProjectiles((p) => p.filter((x) => x.key !== key));
    setBursts((b) => [...b, { key, x: to.x, y: to.y, emoji: emoji === "♨️" ? "💦" : emoji === "💨" ? "🌪️" : "💥" }]);
    setTimeout(() => setBursts((b) => b.filter((x) => x.key !== key)), 600);
  };

  const patchSnowman = (id: string, patch: Partial<PublicSnowman>) =>
    setData((d) => (d ? { ...d, snowmen: d.snowmen.map((s) => (s.id === id ? { ...s, ...patch } : s)) } : d));

  // ---------- การกระทำ ----------
  const attack = async (s: PublicSnowman, weapon: WeaponType) => {
    if (!identity) return;
    setBusy(true);
    try {
      const r = await api<AttackResp>(`/api/snowmen/${s.id}/attack`, {
        method: "POST",
        json: { player_uuid: identity.uuid, player_name: identity.name, weapon_type: weapon },
      });
      if (r.cooldown) setCooldownUntil(Date.now() + r.cooldown * 1000);
      if (weapon !== "snowball")
        setData((d) => (d ? { ...d, inventory: { ...d.inventory, [weapon]: Math.max(0, d.inventory[weapon] - 1) } } : d));
      setSelectedId(null);
      await fly(s.id, WEAPON_EMOJI[weapon]);
      const text = r.result === "SHIELD_BROKEN" ? "🛡️ โล่แตก!" : r.result === "MELTED" ? "💧 ละลาย!" : `-${r.damage}`;
      setHits((h) => ({ ...h, [s.id]: { key: Date.now(), text } }));
      patchSnowman(s.id, {
        hp: r.hp,
        has_shield: r.result === "SHIELD_BROKEN" ? false : s.has_shield,
        status: r.result === "MELTED" ? "MELTED" : s.status,
        last_attacker_name: identity.name,
      });
      if (r.result === "MELTED") showToast(`🚨 คุณถล่มตุ๊กตาของ ${s.owner_name} ละลายแล้ว!`, "boom");
      else if (r.result === "SHIELD_BROKEN") showToast(`🛡️ ${s.owner_name} มีโล่! ทำโล่แตกแล้ว ปาอีกรอบ!`, "warn");
      else showToast(`โดนเต็มๆ! ${s.owner_name} เหลือ ${r.hp} HP`);
      void refresh();
    } catch (e) {
      if (e instanceof ApiError) {
        if (typeof e.data.cooldown === "number") setCooldownUntil(Date.now() + e.data.cooldown * 1000);
        showToast(e.message, "warn");
        if (e.status === 409) void refresh();
      } else showToast("ปาไม่ออก ลองใหม่อีกครั้ง", "warn");
    } finally {
      setBusy(false);
    }
  };

  const like = async (s: PublicSnowman) => {
    if (!identity) return;
    setBusy(true);
    try {
      const r = await api<{ likes_count: number }>(`/api/snowmen/${s.id}/like`, {
        method: "POST",
        json: { player_uuid: identity.uuid },
      });
      patchSnowman(s.id, { likes_count: r.likes_count });
      setHits((h) => ({ ...h, [s.id]: { key: Date.now(), text: "❤️ +1" } }));
      showToast(`ส่งหัวใจให้ ${s.owner_name} แล้ว ❤️`);
      void refresh();
    } catch (e) {
      showToast(e instanceof ApiError ? e.message : "ส่งหัวใจไม่สำเร็จ", "warn");
    } finally {
      setBusy(false);
    }
  };

  const revive = async (s: PublicSnowman, pin?: string): Promise<boolean> => {
    if (!identity) return false;
    setBusy(true);
    try {
      const r = await api<{ revived: boolean; identity?: Identity }>(`/api/snowmen/${s.id}/revive`, {
        method: "POST",
        json: { player_uuid: identity.uuid, pin_code: pin },
      });
      if (r.identity) {
        saveIdentity(r.identity);
        identityRef.current = r.identity;
        setIdentity(r.identity);
        showToast(`ยืนยันตัวตนแล้ว! สวัสดี ${r.identity.name} 👋`);
      }
      if (r.revived) {
        patchSnowman(s.id, { status: "ALIVE", hp: s.max_hp, is_mine: true });
        setHits((h) => ({ ...h, [s.id]: { key: Date.now(), text: "✨ คืนชีพ!" } }));
        showToast(`✨ ${s.snowman_name} กลับมายืนหน้าตึกแล้ว!`);
      }
      void refresh();
      return true;
    } catch (e) {
      showToast(e instanceof ApiError ? e.message : "กู้ชีพไม่สำเร็จ", "warn");
      return false;
    } finally {
      setBusy(false);
    }
  };

  const applyShield = async (s: PublicSnowman) => {
    if (!identity) return;
    setBusy(true);
    try {
      await api(`/api/snowmen/${s.id}/shield`, { method: "POST", json: { player_uuid: identity.uuid } });
      patchSnowman(s.id, { has_shield: true });
      showToast("🛡️ ติดโล่น้ำแข็งเรียบร้อย!");
      void refresh();
    } catch (e) {
      showToast(e instanceof ApiError ? e.message : "ใส่โล่ไม่สำเร็จ", "warn");
    } finally {
      setBusy(false);
    }
  };

  const revenge = (s: PublicSnowman) => {
    const target = s.revenge_target_id;
    if (!target) return;
    setSelectedId(null);
    scrollToSnowman(target);
    setHighlight(target);
    setTimeout(() => setHighlight((h) => (h === target ? null : h)), 9000);
    setTimeout(() => setSelectedId(target), 850);
  };

  const catchSanta = async () => {
    if (!identity) return;
    try {
      const r = await api<{ item: SantaItem; inventory: Inventory }>("/api/santa", {
        method: "POST",
        json: { player_uuid: identity.uuid, player_name: identity.name },
      });
      setData((d) => (d ? { ...d, inventory: r.inventory } : d));
      localStorage.setItem(INV_KEY, JSON.stringify(r.inventory));
      const info = ITEM_INFO[r.item];
      showToast(`🎅 โฮ่ โฮ่ โฮ่! ได้ ${info.emoji} ${info.label} — ${info.desc}`, "boom");
    } catch (e) {
      showToast(e instanceof ApiError ? e.message : "ซานต้าหนีไปแล้ว!", "warn");
    }
  };

  const toggleNight = () => {
    setNight((n) => {
      saveNight(!n);
      return !n;
    });
  };

  const openMine = () => {
    if (mine) {
      scrollToSnowman(mine.id);
      setTimeout(() => setSelectedId(mine.id), 500);
    } else setStudioOpen(true);
  };

  const spriteWidth = (s: PublicSnowman) => 100 * yardScale * (0.78 + 0.42 * (s.pos_y / 100));
  const yardSnowmen = snowmen.filter((s) => !top3Ids.has(s.id));
  const podiumOrder = [top3[1], top3[0], top3[2]];
  const podiumH = [52, 74, 38];

  return (
    <main className={`relative h-dvh overflow-hidden ${night ? "is-night" : ""}`}>
      {/* ---------- Header ---------- */}
      <header className="fixed inset-x-0 top-0 z-[65] flex items-center gap-2 px-3 py-2 sm:px-5">
        <div className="frost-pill flex min-w-0 items-center gap-2 rounded-2xl px-3 py-1.5">
          <span className="text-2xl">☃️</span>
          <div className="min-w-0 leading-tight">
            <h1 className="truncate font-display text-[15px] text-[var(--ink)] sm:text-lg">หมู่บ้านตุ๊กตาหิมะหน้าบริษัท</h1>
            <p className="truncate text-[11px] text-slate-600">
              {snowmen.length} ตัว
              {milestone ? ` · อีก ${milestone.left} ตัวต้นไม้จะได้${milestone.label}` : " · ต้นคริสต์มาสเลเวลสูงสุดแล้ว 🎉"}
            </p>
          </div>
        </div>
        <div className="flex-1" />
        {(inventory.hairdryer > 0 || inventory.hot_water > 0 || inventory.extra_shield > 0) && (
          <div className="frost-pill hidden items-center gap-2 rounded-2xl px-3 py-2 text-sm font-semibold sm:flex" title="ไอเทมลับจากซานต้า">
            {(Object.keys(ITEM_INFO) as SantaItem[]).map((k) =>
              inventory[k] > 0 ? (
                <span key={k} title={ITEM_INFO[k].label}>
                  {ITEM_INFO[k].emoji}×{inventory[k]}
                </span>
              ) : null,
            )}
          </div>
        )}
        <button onClick={toggleNight} className="frost-pill rounded-2xl p-2.5 text-[var(--ink)]" aria-label="สลับกลางวัน/กลางคืน" title="สลับกลางวัน/กลางคืน">
          {night ? <Sun size={19} /> : <Moon size={19} />}
        </button>
        <button onClick={() => setBoardOpen(true)} className="frost-pill rounded-2xl p-2.5 text-[var(--ink)]" aria-label="ตารางจัดอันดับ" title="ตารางจัดอันดับ">
          <Trophy size={19} />
        </button>
        <button
          onClick={() => identity && setIdentityDraft(identity)}
          className="frost-pill hidden items-center gap-1.5 rounded-2xl px-3 py-2 text-sm font-medium text-[var(--ink)] md:flex"
          title="แก้ไขชื่อ/แผนก"
        >
          <UserRound size={16} /> {identity ? `${identity.name} · ${identity.dept}` : "..."}
        </button>
        <button
          onClick={openMine}
          className="flex items-center gap-1.5 rounded-2xl bg-[var(--berry)] px-3.5 py-2.5 font-display text-sm text-white shadow-lg transition hover:brightness-110 sm:text-base"
        >
          {mine ? "⭐ ตุ๊กตาของฉัน" : (<><Plus size={18} /> ปั้นตุ๊กตา</>)}
        </button>
      </header>

      {loadError && (
        <div className="fixed left-1/2 top-16 z-[66] w-[min(92vw,560px)] -translate-x-1/2 rounded-2xl bg-amber-50 px-4 py-2.5 text-center text-sm text-amber-900 shadow-lg">
          ⚠️ {loadError}
        </div>
      )}

      {/* ---------- โลก (เลื่อนซ้าย-ขวาได้) ---------- */}
      <div ref={worldRef} className="world-scroll absolute inset-0 isolate overflow-x-auto overflow-y-hidden">
        <div className="relative h-full" style={{ width: "max(100vw, 1700px)" }}>
          <div className="absolute inset-x-0 top-0" style={{ height: "60%" }}>
            <OfficeScene night={night} />
          </div>

          <div ref={yardRef} className="yard absolute inset-x-0 bottom-11" style={{ top: "56%" }}>
            {/* ต้นคริสต์มาส */}
            <div
              className="absolute left-1/2"
              style={{ top: "46%", transform: `translate(-50%, -100%) scale(${1.05 * yardScale})`, transformOrigin: "50% 100%", zIndex: 44 }}
            >
              <ChristmasTree count={snowmen.length} night={night} />
            </div>

            {/* โพเดียม Top 3 */}
            {top3.length > 0 && (
              <div
                className="absolute left-1/2 flex items-end gap-1"
                style={{ top: "80%", transform: `translate(-50%, -100%) scale(${yardScale})`, transformOrigin: "50% 100%", zIndex: 82 }}
              >
                {podiumOrder.map((s, i) => {
                  const rank = i === 1 ? 1 : i === 0 ? 2 : 3;
                  return (
                    <div key={i} className="flex w-[96px] flex-col items-center">
                      {s ? (
                        <>
                          <span className="text-xl drop-shadow">{["👑", "🥈", "🥉"][rank - 1]}</span>
                          <SnowmanSprite
                            s={s}
                            width={rank === 1 ? 84 : 72}
                            dome
                            onClick={() => setSelectedId(s.id)}
                            highlighted={highlight === s.id}
                            hit={hits[s.id]}
                            showLabel={false}
                          />
                        </>
                      ) : (
                        <div className="h-10" />
                      )}
                      <div
                        className="podium-block mt-1 flex w-full flex-col items-center justify-start rounded-t-lg pt-1 text-white"
                        style={{ height: podiumH[i] }}
                      >
                        <span className="font-display text-lg leading-none">{rank}</span>
                        {s && <span className="max-w-[90px] truncate px-1 text-[10px] font-semibold">{s.owner_name}</span>}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* ตุ๊กตาบนลาน */}
            {yardSnowmen.map((s) => (
              <div
                key={s.id}
                className="absolute"
                style={{
                  left: `${s.pos_x}%`,
                  top: `${s.pos_y}%`,
                  transform: "translate(-50%, -100%)",
                  zIndex: Math.round(s.pos_y) + 10,
                }}
              >
                <SnowmanSprite
                  s={s}
                  width={spriteWidth(s)}
                  onClick={() => setSelectedId(s.id)}
                  highlighted={highlight === s.id}
                  hit={hits[s.id]}
                />
              </div>
            ))}

            {data && snowmen.length === 0 && (
              <button
                onClick={() => setStudioOpen(true)}
                className="frost absolute left-[28%] top-[45%] z-[90] -translate-x-1/2 rounded-3xl px-6 py-4 text-center shadow-xl"
              >
                <div className="font-display text-lg text-[var(--ink)]">ลานยังว่างอยู่เลย!</div>
                <div className="text-sm text-slate-600">มาปั้นตุ๊กตาหิมะตัวแรกของบริษัทกัน ☃️</div>
              </button>
            )}
          </div>

          {!data && !loadError && (
            <div className="absolute inset-0 flex items-center justify-center">
              <Loader2 className="animate-spin text-white" size={36} />
            </div>
          )}
        </div>
      </div>

      <Snowfall />
      <Santa trigger={santaTrigger} onCatch={catchSanta} />
      <Ticker items={data?.ticker ?? []} />

      {/* อาวุธที่กำลังพุ่ง */}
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
              rotate: 540,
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
          className="pointer-events-none fixed left-0 top-0 z-[76] text-5xl"
          initial={{ x: b.x - 24, y: b.y - 24, scale: 0.3, opacity: 1 }}
          animate={{ scale: 1.6, opacity: 0 }}
          transition={{ duration: 0.55 }}
        >
          {b.emoji}
        </motion.div>
      ))}

      {/* Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.key}
            initial={{ y: -20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -20, opacity: 0 }}
            className={`fixed left-1/2 top-16 z-[95] w-max max-w-[92vw] -translate-x-1/2 rounded-2xl px-4 py-2.5 text-center text-sm font-semibold shadow-xl ${
              toast.tone === "boom"
                ? "bg-[var(--berry)] text-white"
                : toast.tone === "warn"
                  ? "bg-amber-100 text-amber-900"
                  : "bg-white text-[var(--ink)]"
            }`}
          >
            {toast.text}
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {selected && (
          <SnowmanCard
            key={selected.id}
            s={selected}
            rank={top3Ids.has(selected.id) ? top3.findIndex((t) => t.id === selected.id) + 1 : null}
            inventory={inventory}
            cooldownLeft={cooldownLeft}
            busy={busy}
            onClose={() => setSelectedId(null)}
            onLike={() => like(selected)}
            onAttack={(w) => attack(selected, w)}
            onRevive={(pin) => revive(selected, pin)}
            onShield={() => applyShield(selected)}
            onRevenge={() => revenge(selected)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {boardOpen && (
          <Leaderboard
            snowmen={snowmen}
            onClose={() => setBoardOpen(false)}
            onPick={(id) => {
              setBoardOpen(false);
              scrollToSnowman(id);
              setTimeout(() => setSelectedId(id), 500);
            }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {studioOpen && identity && (
          <SnowmanStudio
            identity={identity}
            onClose={() => setStudioOpen(false)}
            onIdentityChange={(i) => {
              saveIdentity(i);
              identityRef.current = i;
              setIdentity(i);
            }}
            onCreated={() => {
              setStudioOpen(false);
              scrollToMineNext.current = true;
              showToast("☃️ ตุ๊กตาของคุณไปยืนหน้าตึกแล้ว!", "boom");
              setSantaTrigger((t) => t + 1);
              void refresh();
            }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {identityDraft && (
          <IdentityModal
            initial={identityDraft}
            onCancel={identity ? () => setIdentityDraft(null) : undefined}
            onSave={(i) => {
              saveIdentity(i);
              identityRef.current = i;
              setIdentity(i);
              setIdentityDraft(null);
            }}
          />
        )}
      </AnimatePresence>
    </main>
  );
}
