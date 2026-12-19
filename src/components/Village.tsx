"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Moon, Sun, Trophy, Plus, UserRound, Images } from "lucide-react";
import OfficeScene from "./OfficeScene";
import ChristmasTree, { nextMilestone } from "./ChristmasTree";
import Snowfall from "./Snowfall";
import Santa from "./Santa";
import Ticker from "./Ticker";
import SnowmanSprite, { damageState, type HitFx } from "./SnowmanSprite";
import { artCenter, artHitAt } from "./DamagedSnowman";
import SnowmanCard from "./SnowmanCard";
import SnowmanStudio from "./SnowmanStudio";
import SnowmanGallery from "./SnowmanGallery";
import Leaderboard from "./Leaderboard";
import IdentityModal from "./IdentityModal";
import BossPanel from "./BossPanel";
import { BOSS, buttWindow, type BossWeapon } from "@/lib/boss";
import { DEMO_COUNTS, demoCount, gotoDemo } from "@/lib/demo";
import { api, ApiError, loadIdentity, loadLikedToday, loadNight, saveIdentity, saveLikedToday, saveNight, uuidv4 } from "@/lib/client";
import { depthScale, DOG, DOG_BOSS_EVENT, dogScreen, DOG_RUN_EVENT, type DogBossCue, type DogRunCue, EMPTY_INVENTORY, ITEM_INFO, placeProblem, POLL_INTERVAL_MS, resolveLayout, ROCKET, rocketTargets, santaBagName } from "@/lib/constants";
import type { FxEvent, Identity, Inventory, PublicSnowman, SantaItem, VillageResponse, WeaponType } from "@/lib/types";

const INV_KEY = "osv_inventory";
const WEAPON_EMOJI: Record<WeaponType, string> = { snowball: "⚪", hairdryer: "💨", hot_water: "♨️", fire: "🔥" };
const FX_EMOJI: Record<FxEvent["w"], string> = { ...WEAPON_EMOJI, rocket: "🚀", chicken: "🍗", pee: "💦" };
const BOSS_DMG_KEY = "osv_boss_dmg";
const BOSS_REWARD_KEY = "osv_boss_reward";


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
  /** โล่ที่เหลือหลังโดน */
  shields?: number;
  /** จำนวนชั้นโล่ที่คบเพลิงเผาทิ้ง */
  burned?: number;
};

/** โหมดเลือกจุดบนลาน: ย้ายที่ยืนตุ๊กตาตัวเอง / เล็งจรวด */
type Placing = { kind: "move"; id: string } | { kind: "rocket" };
type RocketHit = { id: string; damage: number; result: "HIT" | "MELTED" | "SHIELD_BROKEN"; hp: number; owner_name: string; shields?: number };

/** โล่ที่เหลือหลังโดนโจมตี (ใช้ค่าจากเซิร์ฟเวอร์ ถ้าไม่มีก็คำนวณเอง) */
const shieldsAfter = (sm: PublicSnowman, r: { result: string; shields?: number }) => {
  const n = r.shields ?? (r.result === "SHIELD_BROKEN" ? Math.max(0, sm.shields - 1) : sm.shields);
  return { shields: n, has_shield: n > 0 };
};

/** z-index ตามความลึก (pos_y) ละเอียด 0.1% ตัวล่างบังตัวบนเสมอ */
const zOf = (y: number) => 100 + Math.round(y * 10);

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** ความกว้างตุ๊กตา (px) ที่ yardScale = 1 และอยู่ลึกสุด×1 — เดิม 100 ดูเล็กเกินบนจอใหญ่ */
const SPRITE_BASE = 150;

export default function Village() {
  const [identity, setIdentity] = useState<Identity | null>(null);
  const [identityDraft, setIdentityDraft] = useState<(Partial<Identity> & { uuid: string }) | null>(null);
  const [data, setData] = useState<VillageResponse | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [night, setNight] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [studioOpen, setStudioOpen] = useState(false);
  const [boardOpen, setBoardOpen] = useState(false);
  /** อัลบั้ม / ดูใกล้ๆ (startId = เปิดดูตัวนี้ทันที) */
  const [gallery, setGallery] = useState<{ startId: string | null } | null>(null);
  /** หน้าต่างเต็มจอบังฉากอยู่ → หยุดเรนเดอร์ 3D ให้เครื่องว่างไปทำงานอื่น */
  // หน้าต่างบังฉากอยู่ → หยุดวาดฉาก 3D (ภาพค้างเฟรมสุดท้าย) คืนแรงเครื่องให้หน้าต่างลื่นๆ
  const sceneHidden = studioOpen || !!gallery || boardOpen || !!identityDraft || !!selectedId;
  /** ตุ๊กตาที่กำลังแก้ไขในสตูดิโอ (null = ปั้นใหม่) */
  const [editingId, setEditingId] = useState<string | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const [cooldownUntil, setCooldownUntil] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [busy, setBusy] = useState(false);
  // ตุ๊กตาที่เรากดหัวใจให้วันนี้ (ใช้สลับปุ่ม ส่งหัวใจ / ยกเลิกหัวใจ)
  const [likedIds, setLikedIds] = useState<string[]>([]);
  const [hits, setHits] = useState<Record<string, HitFx>>({});
  const [highlight, setHighlight] = useState<string | null>(null);
  const [projectiles, setProjectiles] = useState<Projectile[]>([]);
  const [bursts, setBursts] = useState<{ key: number; x: number; y: number; emoji: string; big?: boolean }[]>([]);
  /** ข้อความลอยบนจอ (ดาเมจใส่บอส) */
  const [floats, setFloats] = useState<{ key: number; x: number; y: number; text: string; hot?: boolean }[]>([]);
  const [bossCdUntil, setBossCdUntil] = useState(0);
  /** ดาเมจของเราใส่บอสรอบนี้ (จำไว้ในเครื่อง) */
  const [bossMine, setBossMine] = useState<{ id: string; total: number }>({ id: "", total: 0 });
  const fxSeen = useRef<number | null>(null);
  const [placing, setPlacing] = useState<Placing | null>(null);
  /** จุดที่เล็งอยู่ (เปอร์เซ็นต์ของลาน) · locked = คลิกเลือกแล้ว รอกดยืนยัน */
  const [aim, setAim] = useState<{ x: number; y: number; locked: boolean } | null>(null);
  /** หมาไอเนสที่กำลังวิ่งบนจอ (ตำแหน่งเป็นเปอร์เซ็นต์ของลาน) */
  const [dogRun, setDogRun] = useState<{
    id: string;
    targetId: string;
    from: { x: number; y: number };
    to: { x: number; y: number };
    durationMs: number;
    peeing: boolean;
    big: boolean;
  } | null>(null);
  /** นาฬิกาเซิร์ฟเวอร์ - นาฬิกาเครื่องนี้ (ms) */
  const clockOffset = useRef(0);
  const dogShown = useRef<{ id: string; resolved: boolean } | null>(null);
  const [santaTrigger, setSantaTrigger] = useState(0);
  const [yardScale, setYardScale] = useState(1);
  const [demo, setDemo] = useState<number | null>(null);
  /** ฉากหลังเป็น 3D เต็มจอหรือไม่ (ถ้าใช่ ลานต้องโปร่งใสให้เห็นพื้นหิมะ 3D) */
  const [scene3d, setScene3d] = useState(false);
  // หน้าโหลด: บังไว้จนฉากหลังวาดเฟรมแรกเสร็จ + ได้ข้อมูลหมู่บ้าน (กันเห็นฉากครึ่งๆ กลางๆ)
  const [sceneReady, setSceneReady] = useState(false);
  const onSceneReady = useCallback(() => setSceneReady(true), []);
  const booting = !sceneReady || (!data && !loadError);
  useEffect(() => {
    const t = setTimeout(() => setSceneReady(true), 15000); // กันค้าง ถ้า 3D ช้าผิดปกติ
    return () => clearTimeout(t);
  }, []);
  /** ตำแหน่งโคนต้นคริสต์มาส เป็นสัดส่วนความสูงของโลก (ให้ฉาก 3D วางลานหิน/วงแสงตรงนั้น) */
  const [treeAnchorY, setTreeAnchorY] = useState(0.81);

  const worldRef = useRef<HTMLDivElement>(null);
  const yardRef = useRef<HTMLDivElement>(null);
  const identityRef = useRef<Identity | null>(null);
  identityRef.current = identity;
  const prevCount = useRef<number | null>(null);
  const scrollToMineNext = useRef(false);

  // ---------- เริ่มต้น: ตัวตน + โหมดกลางวัน/กลางคืน ----------
  useEffect(() => {
    setNight(loadNight());
    setLikedIds(loadLikedToday());
    setDemo(demoCount());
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

  // ---------- ดึงข้อมูลหมู่บ้าน (Polling ทุก 5 วินาที) ----------
  const lastSig = useRef("");
  const refresh = useCallback(async () => {
    const me = identityRef.current?.uuid ?? "";
    try {
      const res = await api<VillageResponse>(`/api/village?player=${encodeURIComponent(me)}`);
      if (typeof res.server_now === "number") clockOffset.current = res.server_now - Date.now();
      // ข้อมูลเหมือนรอบก่อน → ไม่ต้อง setState (กันทั้งหมู่บ้านเรนเดอร์ใหม่ทุกรอบ poll)
      // (ไม่นับ server_now ที่เปลี่ยนทุกครั้ง)
      const sig = JSON.stringify({ ...res, server_now: 0 });
      if (sig !== lastSig.current) {
        lastSig.current = sig;
        setData(res);
      }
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
    // กลับมาที่แท็บ → ดึงใหม่ทันที ไม่ต้องรอรอบ poll
    const onVisible = () => {
      if (!document.hidden) void refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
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
      const worldH = el.parentElement?.clientHeight ?? 0;
      if (worldH > 0) setTreeAnchorY((el.offsetTop + el.offsetHeight * 0.46) / worldH);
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
    const b = box.getBoundingClientRect();
    box.scrollTo({
      left: box.scrollLeft + r.left - b.left + r.width / 2 - box.clientWidth / 2,
      top: box.scrollTop + r.top - b.top + r.height / 2 - box.clientHeight / 2,
      behavior: "smooth",
    });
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
    setBursts((b) => [...b, { key, x: to.x, y: to.y, emoji: emoji === "♨️" ? "💦" : emoji === "💨" ? "🌪️" : emoji === "🔥" ? "🔥" : "💥" }]);
    setTimeout(() => setBursts((b) => b.filter((x) => x.key !== key)), 600);
  };

  const patchSnowman = (id: string, patch: Partial<PublicSnowman>) =>
    setData((d) => (d ? { ...d, snowmen: d.snowmen.map((s) => (s.id === id ? { ...s, ...patch } : s)) } : d));

  // ---------- เลือกจุดบนลาน (ย้ายที่ยืน / เล็งจรวด) ----------
  const yardPoint = (clientX: number, clientY: number) => {
    const r = yardRef.current!.getBoundingClientRect();
    return { x: ((clientX - r.left) / r.width) * 100, y: ((clientY - r.top) / r.height) * 100 };
  };
  /** จุดเท้าของตุ๊กตาบนแท่น Top 3 เป็นเปอร์เซ็นต์ของลาน (อ่านจากตำแหน่งจริงบนจอ) */
  const podiumPoint = (id: string) => {
    const yard = yardRef.current;
    const el = yard?.querySelector<HTMLElement>(`.podium-spot [data-snowman-id="${id}"]`);
    if (!yard || !el) return null;
    const yr = yard.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    return { x: ((r.left + r.width / 2 - yr.left) / yr.width) * 100, y: ((r.bottom - yr.top) / yr.height) * 100 };
  };
  const cancelPlacing = () => {
    setPlacing(null);
    setAim(null);
  };
  useEffect(() => {
    if (!placing) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && cancelPlacing();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [placing]);

  /** โจมตีไม่ได้เพราะอะไร: ต้องมีตุ๊กตาที่ยังยืนอยู่ */
  const attackBlockOf = (m: PublicSnowman | null) => (!m ? "no_snowman" : m.status === "MELTED" ? "melted" : null);

  const startRocket = () => {
    const block = attackBlockOf(mine);
    if (block) {
      showToast(block === "no_snowman" ? "ปั้นตุ๊กตาของตัวเองก่อน ถึงจะยิงจรวดได้ ☃️" : "ตุ๊กตาของคุณละลายอยู่ คืนชีพก่อนถึงจะยิงจรวดได้ ⛄", "warn");
      return;
    }
    setSelectedId(null);
    setAim(null);
    setPlacing({ kind: "rocket" });
  };

  const moveSnowman = async (id: string, x: number, y: number) => {
    if (!identity) return;
    setBusy(true);
    try {
      const r = await api<{ pos_x: number; pos_y: number }>(`/api/snowmen/${id}/move`, {
        method: "POST",
        json: { player_uuid: identity.uuid, pos_x: x, pos_y: y },
      });
      patchSnowman(id, { pos_x: r.pos_x, pos_y: r.pos_y });
      cancelPlacing();
      showToast("📍 ย้ายที่ยืนแล้ว! (ย้ายใหม่ได้อีกใน 10 นาที)");
      setHighlight(id);
      setTimeout(() => setHighlight((h) => (h === id ? null : h)), 3000);
      void refresh();
    } catch (e) {
      showToast(e instanceof ApiError ? e.message : "ย้ายไม่สำเร็จ", "warn");
      if (e instanceof ApiError && e.status === 429) cancelPlacing();
    } finally {
      setBusy(false);
    }
  };

  const fireRocket = async (x: number, y: number) => {
    if (!identity || !yardRef.current) return;
    setBusy(true);
    try {
      const r = await api<{ hits: RocketHit[] }>("/api/rocket", {
        method: "POST",
        json: { player_uuid: identity.uuid, player_name: identity.name, x, y },
      });
      cancelPlacing();
      setData((d) => (d ? { ...d, inventory: { ...d.inventory, rocket: Math.max(0, d.inventory.rocket - 1) } } : d));
      // จรวดพุ่งจากล่างจอไปจุดระเบิด
      const yr = yardRef.current.getBoundingClientRect();
      const to = { x: yr.left + (x / 100) * yr.width, y: yr.top + (y / 100) * yr.height };
      const key = Date.now();
      setProjectiles((p) => [...p, { key, emoji: "🚀", from: { x: window.innerWidth / 2, y: window.innerHeight - 70 }, to }]);
      await wait(650);
      setProjectiles((p) => p.filter((q) => q.key !== key));
      setBursts((b) => [...b, { key, x: to.x, y: to.y, emoji: "💥", big: true }]);
      setTimeout(() => setBursts((b) => b.filter((q) => q.key !== key)), 900);
      const t = Date.now();
      setHits((h) => {
        const next = { ...h };
        for (const hit of r.hits)
          next[hit.id] = {
            key: t,
            text: hit.result === "SHIELD_BROKEN" ? "🛡️ โล่แตก!" : hit.result === "MELTED" ? "💧 ละลาย!" : `-${hit.damage}`,
            impact: hit.result !== "SHIELD_BROKEN",
          };
        return next;
      });
      setData((d) =>
        d
          ? {
              ...d,
              snowmen: d.snowmen.map((sm) => {
                const hit = r.hits.find((q) => q.id === sm.id);
                if (!hit) return sm;
                return {
                  ...sm,
                  hp: hit.hp,
                  ...shieldsAfter(sm, hit),
                  status: hit.result === "MELTED" ? "MELTED" : sm.status,
                  last_attacker_name: identity.name,
                };
              }),
            }
          : d,
      );
      const melted = r.hits.filter((h) => h.result === "MELTED").length;
      showToast(
        r.hits.length === 0
          ? "🚀 จรวดตกลงลานโล่งๆ ไม่โดนใครเลย 😅"
          : `🚀💥 โดน ${r.hits.length} ตัว${melted ? ` ละลาย ${melted} ตัว!` : "!"}`,
        r.hits.length ? "boom" : "warn",
      );
      void refresh();
    } catch (e) {
      showToast(e instanceof ApiError ? e.message : "ยิงจรวดไม่สำเร็จ", "warn");
      void refresh();
    } finally {
      setBusy(false);
    }
  };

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
      const text =
        r.result === "SHIELD_BROKEN" ? "🛡️ โล่แตก!"
        : r.result === "MELTED" ? "💧 ละลาย!"
        : weapon === "fire" && (r.burned ?? s.shields) > 0 ? `🔥 เผาโล่ ${r.burned ?? s.shields} ชั้น! -${r.damage}`
        : `-${r.damage}`;
      setHits((h) => ({ ...h, [s.id]: { key: Date.now(), text, impact: r.result !== "SHIELD_BROKEN" } }));
      patchSnowman(s.id, {
        hp: r.hp,
        ...shieldsAfter(s, r),
        status: r.result === "MELTED" ? "MELTED" : s.status,
        last_attacker_name: identity.name,
      });
      if (r.result === "MELTED") showToast(`🚨 คุณถล่มตุ๊กตาของ ${s.owner_name} ละลายแล้ว!`, "boom");
      else if (r.result === "SHIELD_BROKEN") {
        const left = r.shields ?? Math.max(0, s.shields - 1);
        showToast(left > 0 ? `🛡️ โล่แตก 1 ชั้น! ${s.owner_name} ยังเหลือโล่อีก ${left} ชั้น` : `🛡️ ${s.owner_name} มีโล่! ทำโล่แตกแล้ว ปาอีกรอบ!`, "warn");
      }
      else if (r.burned) showToast(`🔥 เผาโล่ ${r.burned} ชั้นวอดวาย! ${s.owner_name} เหลือ ${r.hp} HP`, "boom");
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

  const markLiked = (id: string, on: boolean) => {
    // อ่านจากเครื่องใหม่ทุกครั้ง เผื่อข้ามวันแล้ว (รายการเมื่อวานจะถูกล้าง)
    const cur = loadLikedToday().filter((x) => x !== id);
    const next = on ? [...cur, id] : cur;
    saveLikedToday(next);
    setLikedIds(next);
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
      markLiked(s.id, true);
      setHits((h) => ({ ...h, [s.id]: { key: Date.now(), text: "❤️ +1" } }));
      showToast(`ส่งหัวใจให้ ${s.owner_name} แล้ว ❤️`);
      void refresh();
    } catch (e) {
      // กดจากเครื่องอื่นไปแล้ว → ให้ปุ่มกลายเป็น "ยกเลิกหัวใจ"
      if (e instanceof ApiError && e.status === 429) markLiked(s.id, true);
      showToast(e instanceof ApiError ? e.message : "ส่งหัวใจไม่สำเร็จ", "warn");
    } finally {
      setBusy(false);
    }
  };

  const unlike = async (s: PublicSnowman) => {
    if (!identity) return;
    setBusy(true);
    try {
      const r = await api<{ likes_count: number }>(`/api/snowmen/${s.id}/like`, {
        method: "DELETE",
        json: { player_uuid: identity.uuid },
      });
      patchSnowman(s.id, { likes_count: r.likes_count });
      markLiked(s.id, false);
      setHits((h) => ({ ...h, [s.id]: { key: Date.now(), text: "💔 -1" } }));
      showToast(`ยกเลิกหัวใจที่ให้ ${s.owner_name} แล้ว`);
      void refresh();
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) markLiked(s.id, false);
      showToast(e instanceof ApiError ? e.message : "ยกเลิกหัวใจไม่สำเร็จ", "warn");
    } finally {
      setBusy(false);
    }
  };

  /** เริ่มมินิเกมซ้อนก้อนหิมะ (ให้เซิร์ฟเวอร์จดเวลาเริ่ม) */
  const reviveStart = async (s: PublicSnowman): Promise<boolean> => {
    if (!identity) return false;
    try {
      await api(`/api/snowmen/${s.id}/revive`, { method: "POST", json: { player_uuid: identity.uuid, start: true } });
      return true;
    } catch (e) {
      showToast(e instanceof ApiError ? e.message : "เริ่มปั้นไม่สำเร็จ", "warn");
      void refresh();
      return false;
    }
  };

  /** game = true: เล่นมินิเกมจบแล้ว ขอคืนชีพ · ไม่มี game: ยืนยัน PIN อย่างเดียว */
  const revive = async (s: PublicSnowman, pin?: string, game?: boolean): Promise<boolean> => {
    if (!identity) return false;
    setBusy(true);
    try {
      const r = await api<{ revived: boolean; identity?: Identity }>(`/api/snowmen/${s.id}/revive`, {
        method: "POST",
        json: { player_uuid: identity.uuid, pin_code: pin, game },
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
      const r = await api<{ shields?: number }>(`/api/snowmen/${s.id}/shield`, { method: "POST", json: { player_uuid: identity.uuid } });
      const n = r.shields ?? s.shields + 1;
      patchSnowman(s.id, { has_shield: true, shields: n });
      setData((d) => (d ? { ...d, inventory: { ...d.inventory, extra_shield: Math.max(0, d.inventory.extra_shield - 1) } } : d));
      showToast(`🛡️ ติดโล่น้ำแข็งแล้ว! ตอนนี้มี ${n} ชั้น`);
      void refresh();
    } catch (e) {
      showToast(e instanceof ApiError ? e.message : "ใส่โล่ไม่สำเร็จ", "warn");
    } finally {
      setBusy(false);
    }
  };

  const heal = async (s: PublicSnowman) => {
    if (!identity) return;
    setBusy(true);
    try {
      const r = await api<{ hp: number }>(`/api/snowmen/${s.id}/heal`, {
        method: "POST",
        json: { player_uuid: identity.uuid, player_name: identity.name },
      });
      const gained = r.hp - s.hp;
      patchSnowman(s.id, { hp: r.hp });
      setData((d) => (d ? { ...d, inventory: { ...d.inventory, mitten: Math.max(0, d.inventory.mitten - 1) } } : d));
      setHits((h) => ({ ...h, [s.id]: { key: Date.now(), text: s.is_mine ? `🧤 +${gained}` : `🤝 +${gained}` } }));
      showToast(s.is_mine ? `🧤 ปั้นหิมะเติมแล้ว! กลับมา ${r.hp} HP` : `🤝 ช่วย ${s.owner_name} ปั้นหิมะแล้ว! กลับมา ${r.hp} HP`);
      void refresh();
    } catch (e) {
      showToast(e instanceof ApiError ? e.message : "เติมหิมะไม่สำเร็จ", "warn");
      void refresh();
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
      const r = await api<{ item: SantaItem; items?: SantaItem[]; inventory: Inventory }>("/api/santa", {
        method: "POST",
        json: { player_uuid: identity.uuid, player_name: identity.name },
      });
      setData((d) => (d ? { ...d, inventory: r.inventory } : d));
      localStorage.setItem(INV_KEY, JSON.stringify(r.inventory));
      const items = r.items?.length ? r.items : [r.item];
      const bag = santaBagName(items.length);
      if (bag) {
        showToast(`${bag}!! 🎅 โฮ่ โฮ่ โฮ่! ได้ ${items.length} ชิ้น: ${items.map((i) => `${ITEM_INFO[i].emoji} ${ITEM_INFO[i].label}`).join(" + ")}`, "boom");
      } else {
        const info = ITEM_INFO[items[0]];
        showToast(`🎅 โฮ่ โฮ่ โฮ่! ได้ ${info.emoji} ${info.label} — ${info.desc}`, "boom");
      }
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

  const yardSnowmen = useMemo(() => snowmen.filter((s) => !top3Ids.has(s.id)), [snowmen, top3Ids]);
  // ตำแหน่งที่ใช้แสดงผล: แยกตัวที่ทับกันออก (คำนวณใหม่เฉพาะเมื่อพิกัด/สถานะเปลี่ยน ไม่ใช่ทุกครั้งที่ HP เปลี่ยน)
  const layoutKey = yardSnowmen.map((s) => `${s.id}:${s.pos_x}:${s.pos_y}:${s.status}`).join("|");
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const layout = useMemo(() => resolveLayout(yardSnowmen), [layoutKey]);
  const posOf = (s: PublicSnowman) => layout.get(s.id) ?? { x: s.pos_x, y: s.pos_y };
  // มิติความลึก: ตัวที่อยู่ไกล (บน) เล็กลงถึง 0.75x ตัวที่อยู่ใกล้จอ (ล่าง) ใหญ่ขึ้นถึง 1.1x
  /** ขนาดลานจริงบนจอ (รวมซูม) */
  const ys = yardScale;
  const spriteWidth = (s: PublicSnowman) => SPRITE_BASE * ys * depthScale(posOf(s).y);
  /**
   * กรอบคลิกของตุ๊กตาเป็นสี่เหลี่ยม (รวมส่วนโปร่งใสรอบตัว) ตัวที่ยืนหน้าจึงบังตัวหลังทั้งที่มองเห็นตัวหลังอยู่
   * → ดูทุกตัวที่ซ้อนอยู่ใต้เมาส์ (บนสุดก่อน) แล้วเลือกตัวแรกที่จุดนั้นเป็นเนื้อตุ๊กตาจริง
   *   ไม่โดนเนื้อตัวไหนเลย → เลือกตัวที่กลางตัวใกล้จุดคลิกที่สุด
   */
  const pickSnowman = (e: React.MouseEvent) => {
    if (placing) {
      // กำลังเลือกจุด: คลิกบนลาน = ล็อกจุดนั้น (ไม่เปิดการ์ดตุ๊กตา)
      e.stopPropagation();
      e.preventDefault();
      const p = yardPoint(e.clientX, e.clientY);
      setAim({ ...p, locked: true });
      return;
    }
    const btns = document
      .elementsFromPoint(e.clientX, e.clientY)
      .map((el) => el.closest<HTMLElement>("[data-snowman-id]"))
      .filter((el, i, a): el is HTMLElement => !!el && a.indexOf(el) === i && !!yardRef.current?.contains(el));
    if (btns.length < 2) return; // ไม่ซ้อนกัน ปล่อยให้ปุ่มจัดการเอง
    let best: string | null = null;
    let bestDist = Infinity;
    for (const el of btns) {
      const id = el.dataset.snowmanId!;
      const sm = snowmen.find((x) => x.id === id);
      if (!sm) continue;
      const r = el.getBoundingClientRect();
      const u = (e.clientX - r.left) / r.width;
      const v = (e.clientY - r.top) / r.height;
      // ป้ายชื่อใต้ตัว / แถบเลือดเหนือหัว นับว่าโดนตัวนั้น
      const hit = v < 0 || v > 1 ? true : damageState(sm) === "melted" ? v > 0.45 : artHitAt(sm.image_url, u, v);
      if (hit !== false) {
        best = id;
        break;
      }
      const c = artCenter(sm.image_url) ?? { u: 0.5, v: 0.55 };
      const dist = Math.hypot((u - c.u) * r.width, (v - c.v) * r.height);
      if (dist < bestDist) {
        bestDist = dist;
        best = id;
      }
    }
    if (best) {
      e.stopPropagation();
      setSelectedId(best);
    }
  };
  // ---------- 🐕 หมาไอเนส ----------
  const dog = data?.dog ?? null;
  useEffect(() => {
    if (!dog || booting) return; // หน้ายังโหลดไม่เสร็จ: ไม่ต้องวิ่ง (ไม่มีใครเห็น)
    const shown = dogShown.current;
    if (dog.phase === "run" && shown?.id !== dog.id) {
      const left = dog.strike_at - clockOffset.current - Date.now();
      if (left < 600) return; // มาไม่ทันดูตอนวิ่งแล้ว
      const target = snowmen.find((x) => x.id === dog.target_id);
      if (!target) return;
      const to = top3Ids.has(target.id) ? (podiumPoint(target.id) ?? posOf(target)) : posOf(target);
      dogShown.current = { id: dog.id, resolved: false };
      // ยืนข้างๆ ตุ๊กตา (ไม่ทับตัว) แล้วยกขาใส่
      const side = to.x > 50 ? -1 : 1;
      // ฉาก 3D: ให้หมาดำตัวจริงในฉากวิ่งไปเอง (ส่งพิกัดบนจอไป ฉาก 3D แปลงเป็นจุดบนพื้นหิมะ)
      const yard = yardRef.current;
      if (scene3d && yard) {
        const yr = yard.getBoundingClientRect();
        const px = (p: { x: number; y: number }) => ({ x: yr.left + (p.x / 100) * yr.width, y: yr.top + (p.y / 100) * yr.height });
        const target = px(to);
        let stand = px({ x: to.x + side * 3, y: to.y + 1.5 });
        // ตุ๊กตาบนแท่น: แท่น (HTML) บังพื้นด้านหลัง → ยืนข้างแท่นด้านนอกแทน
        const podium = yard.querySelector<HTMLElement>(`.podium-spot [data-snowman-id="${dog.target_id}"]`)?.closest<HTMLElement>(".podium-spot")?.parentElement;
        if (top3Ids.has(dog.target_id) && podium) {
          const pr = podium.getBoundingClientRect();
          const left = target.x < pr.left + pr.width / 2;
          stand = { x: left ? pr.left - 28 : pr.right + 28, y: pr.bottom - 6 };
          target.y = pr.bottom - 6;
        }
        const cue: DogRunCue = { id: dog.id, stand, target, strikeInMs: left };
        window.dispatchEvent(new CustomEvent<DogRunCue>(DOG_RUN_EVENT, { detail: cue }));
      }
      setDogRun({
        id: dog.id,
        targetId: dog.target_id,
        from: { x: 50, y: 47 },
        to: { x: to.x + side * 2.2, y: to.y },
        durationMs: left,
        peeing: false,
        big: top3Ids.has(target.id), // ตุ๊กตาบนแท่นขยายใหญ่ หมาก็ต้องใหญ่ตาม
      });
      const t1 = setTimeout(() => setDogRun((d) => (d?.id === dog.id ? { ...d, peeing: true } : d)), left);
      const t2 = setTimeout(() => void refresh(), left + 400); // ถึงเวลาฉี่: ให้เซิร์ฟเวอร์ตัดสินผล
      return () => {
        clearTimeout(t1);
        clearTimeout(t2);
      };
    }
    if (dog.phase === "done" && shown?.id === dog.id && !shown.resolved) {
      shown.resolved = true;
      const target = snowmen.find((x) => x.id === dog.target_id);
      const text =
        dog.result === "SHIELD_BROKEN" ? "🛡️ โล่แตก!" : dog.result === "MELTED" ? "💦 ฉี่ใส่! ละลาย!" : dog.result === "HIT" ? `💦 -${DOG.damage}` : "🐕 ?";
      if (dog.result !== "MISSED") setHits((h) => ({ ...h, [dog.target_id]: { key: Date.now(), text, impact: dog.result !== "SHIELD_BROKEN" } }));
      if (target?.is_mine)
        showToast(
          dog.result === "SHIELD_BROKEN" ? "🐕💦 ไอเนสฉี่ใส่ตุ๊กตาของคุณ! โชคดีมีโล่กันไว้" : "🐕💦 ไอเนสฉี่ใส่ตุ๊กตาของคุณจนละลาย! ไปซ้อนก้อนหิมะคืนชีพเร็ว",
          "boom",
        );
      const t = setTimeout(() => setDogRun((d) => (d?.id === dog.id ? null : d)), 1800);
      return () => clearTimeout(t);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dog?.id, dog?.phase, booting]);

  // ---------- 👀 การโจมตีของคนอื่น (ทุกเครื่องเห็น) + 🐕‍🦺 บอส ----------
  const boss = data?.boss ?? null;
  const bossActive = boss?.phase === "active";
  const serverNow = now + clockOffset.current;

  // นาฬิกาเดินทุกครึ่งวินาทีระหว่างบอสอยู่ (นับถอยหลังก้นโผล่ / ไก่ / หนี)
  useEffect(() => {
    if (!bossActive) return;
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, [bossActive]);

  // ดาเมจของเราที่จำไว้ (เปลี่ยนรอบบอสแล้วเริ่มนับใหม่)
  useEffect(() => {
    if (!boss) return;
    try {
      const saved = JSON.parse(localStorage.getItem(BOSS_DMG_KEY) ?? "null") as { id: string; total: number } | null;
      setBossMine(saved?.id === boss.id ? saved : { id: boss.id, total: 0 });
    } catch {
      setBossMine({ id: boss.id, total: 0 });
    }
  }, [boss?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  /** จุดบนจอของบอส: หมาดำในฉาก 3D (ถ้ามี) ไม่งั้นโคนต้นคริสต์มาส */
  const bossPoint = () => {
    if (scene3d && Date.now() - dogScreen.at < 1500) return { x: dogScreen.x, y: dogScreen.y };
    const yr = yardRef.current?.getBoundingClientRect();
    return yr ? { x: yr.left + yr.width / 2, y: yr.top + yr.height * 0.3 } : { x: window.innerWidth / 2, y: window.innerHeight / 2 };
  };
  const snowmanPoint = (id: string | null) => {
    if (!id) return null;
    const el = document.querySelector<HTMLElement>(`[data-snowman-id="${id}"]`);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height * 0.45 };
  };
  const floatText = (x: number, y: number, text: string, hot = false) => {
    const key = Date.now() + Math.random();
    setFloats((f) => [...f.slice(-12), { key, x: x + (Math.random() - 0.5) * 60, y, text, hot }]);
    setTimeout(() => setFloats((f) => f.filter((q) => q.key !== key)), 1400);
  };
  /** ของพุ่งจากจุดหนึ่งไปอีกจุด แล้วแตกกระจาย */
  const flyBetween = async (from: { x: number; y: number }, to: { x: number; y: number }, emoji: string) => {
    const key = Date.now() + Math.random();
    setProjectiles((p) => [...p, { key, emoji, from, to }]);
    await wait(650);
    setProjectiles((p) => p.filter((x) => x.key !== key));
    setBursts((b) => [...b, { key, x: to.x, y: to.y, emoji: emoji === "♨️" || emoji === "💦" ? "💦" : emoji === "💨" ? "🌪️" : emoji === "🔥" ? "🔥" : emoji === "🍗" ? "😋" : "💥", big: emoji === "🚀" }]);
    setTimeout(() => setBursts((b) => b.filter((x) => x.key !== key)), 700);
  };
  const bottomPoint = () => ({ x: window.innerWidth / 2 + (Math.random() - 0.5) * 200, y: window.innerHeight - 60 });
  const hitText = (r: FxEvent["r"], d: number | undefined, by: string) =>
    r === "SHIELD_BROKEN" ? `🛡️ โล่แตก · ${by}` : r === "MELTED" ? `💧 ละลาย! · ${by}` : `-${d ?? ""} · ${by}`;

  const playFx = async (e: FxEvent) => {
    const emoji = FX_EMOJI[e.w] ?? "⚪";
    const from = e.from === "boss" ? bossPoint() : (snowmanPoint(e.from) ?? bottomPoint());
    if (e.w === "rocket") {
      const yr = yardRef.current?.getBoundingClientRect();
      if (!yr || e.x == null || e.y == null) return;
      await flyBetween(from, { x: yr.left + (e.x / 100) * yr.width, y: yr.top + (e.y / 100) * yr.height }, emoji);
      const t = Date.now();
      setHits((h) => {
        const next = { ...h };
        for (const q of e.hits ?? []) next[q.id] = { key: t, text: hitText(q.r, q.d, e.by), impact: q.r !== "SHIELD_BROKEN" };
        return next;
      });
      return;
    }
    if (e.to === "boss") {
      const to = bossPoint();
      await flyBetween(from, to, emoji);
      if (e.w === "chicken") floatText(to.x, to.y - 40, `🍗 ${e.by} ล่อไก่! ตีแรง ×2`, true);
      else floatText(to.x, to.y - 30, `-${e.d}${(e.mult ?? 1) > 1 ? ` ×${e.mult}` : ""} · ${e.by}`, (e.mult ?? 1) > 1);
      return;
    }
    const to = snowmanPoint(e.to);
    if (!to) return;
    await flyBetween(from, to, emoji);
    setHits((h) => ({ ...h, [e.to]: { key: Date.now(), text: hitText(e.r, e.d, e.w === "pee" ? "ไอเนส" : e.by), impact: e.r !== "SHIELD_BROKEN" } }));
  };

  // เล่นแอนิเมชันการโจมตีใหม่ๆ ของคนอื่น (เปิดหน้ามาครั้งแรกไม่เล่นย้อนหลัง · ไม่เกินรอบละ 5 ลูก)
  useEffect(() => {
    const list = data?.fx;
    if (!list) return;
    const newest = list[0]?.at ?? 0;
    const seen = fxSeen.current;
    fxSeen.current = Math.max(seen ?? 0, newest);
    if (seen === null || booting || document.hidden) return;
    const myId = snowmen.find((x) => x.is_mine)?.id;
    const fresh = list.filter((e) => e.at > seen && !(myId && e.from === myId)).reverse().slice(-5);
    const timers = fresh.map((e, i) => setTimeout(() => void playFx(e), i * 380));
    return () => timers.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data?.fx]);

  // ฉาก 3D: หมาดำร่างยักษ์ตอนบอสอยู่ · หันก้นตอนก้นโผล่ · ก้มกินตอนล่อไก่
  const buttNow = !!boss && bossActive && buttWindow(boss.started_at, serverNow).active;
  const chickenNow = !!boss?.chicken && boss.chicken.until > serverNow;
  useEffect(() => {
    window.dispatchEvent(new CustomEvent<DogBossCue>(DOG_BOSS_EVENT, { detail: { active: bossActive, butt: buttNow, chicken: chickenNow } }));
  }, [bossActive, buttNow, chickenNow, scene3d]);

  // ปราบบอสสำเร็จ → ถามเซิร์ฟเวอร์ว่าเราได้อะไร (ครั้งเดียวต่อรอบ)
  useEffect(() => {
    if (!boss || boss.phase !== "won" || !identity || booting) return;
    if (localStorage.getItem(BOSS_REWARD_KEY) === boss.id) return;
    localStorage.setItem(BOSS_REWARD_KEY, boss.id);
    void (async () => {
      try {
        const r = await api<{ reward: { items: SantaItem[]; dmg: number; rank: number; champion: boolean; lastHit: boolean } | null }>(
          `/api/boss/reward?player=${encodeURIComponent(identity.uuid)}&id=${encodeURIComponent(boss.id)}`,
        );
        const rw = r.reward;
        if (!rw) return;
        if (!rw.items.length) {
          showToast(`🐕‍🦺 ปราบไอเนสสำเร็จ! คุณตีไป ${rw.dmg.toLocaleString()} ยังไม่ถึง ${BOSS.rewardMinShare * 100}% ของเลือดบอส เลยไม่ได้ส่วนแบ่ง รอบหน้าตีอีกนะ`, "warn");
          return;
        }
        const list = rw.items.map((i) => ITEM_INFO[i].emoji).join("");
        showToast(
          `🎁 ได้ของจากการปราบไอเนส ${rw.items.length} ชิ้น ${list}${rw.champion ? " · 🏅 คุณคือผู้ปราบไอเนส!" : ""}${rw.lastHit ? " · 🎯 ตีตัวสุดท้าย!" : ""} (อันดับ ${rw.rank})`,
          "boom",
        );
        void refresh();
      } catch {
        /* ไม่เป็นไร ของเข้ากระเป๋าแล้ว */
      }
    })();
  }, [boss?.id, boss?.phase, identity, booting]); // eslint-disable-line react-hooks/exhaustive-deps

  const bossCdLeft = Math.max(0, Math.ceil((bossCdUntil - now) / 1000));
  const attackBoss = async (w: BossWeapon) => {
    if (!identity || !boss) return;
    setBusy(true);
    try {
      const r = await api<{ damage?: number; mult?: number; tags?: string[]; hp?: number; my_total?: number; killed?: boolean; cooldown?: number; chicken?: { by: string; until: number } }>(
        "/api/boss/attack",
        { method: "POST", json: { player_uuid: identity.uuid, player_name: identity.name, weapon: w } },
      );
      if (w !== "snowball") setData((d) => (d ? { ...d, inventory: { ...d.inventory, [w]: Math.max(0, d.inventory[w] - 1) } } : d));
      if (r.cooldown) setBossCdUntil(Date.now() + r.cooldown * 1000);
      const to = bossPoint();
      if (w === "chicken") {
        setData((d) => (d?.boss ? { ...d, boss: { ...d.boss, chicken: r.chicken ?? null } } : d));
        await flyBetween(bottomPoint(), to, "🍗");
        floatText(to.x, to.y - 40, "🍗 ไอเนสมัวกินไก่! ทุกคนตีแรง ×2", true);
        showToast("🍗 ล่อไก่สำเร็จ! 30 วินาทีนี้ทุกคนตีแรง ×2", "boom");
      } else {
        await flyBetween(bottomPoint(), to, FX_EMOJI[w]);
        floatText(to.x, to.y - 30, `-${r.damage}${(r.tags ?? []).length ? ` ${(r.tags ?? []).join(" ")}` : ""}`, (r.mult ?? 1) > 1);
        setData((d) => (d?.boss ? { ...d, boss: { ...d.boss, hp: r.hp ?? d.boss.hp } } : d));
        const next = { id: boss.id, total: r.my_total ?? 0 };
        setBossMine(next);
        localStorage.setItem(BOSS_DMG_KEY, JSON.stringify(next));
        if (r.killed) showToast("🎯 คุณตีตัวสุดท้าย ปราบไอเนสร่างยักษ์สำเร็จ! ได้ถุงพิเศษเพิ่ม", "boom");
      }
      void refresh();
    } catch (e) {
      if (e instanceof ApiError) {
        if (typeof e.data.cooldown === "number") setBossCdUntil(Date.now() + e.data.cooldown * 1000);
        showToast(e.message, "warn");
        if (e.status === 409) void refresh();
      } else showToast("ปาไม่ออก ลองใหม่อีกครั้ง", "warn");
    } finally {
      setBusy(false);
    }
  };
  // คูลดาวน์ปาบอสเดินนาฬิกาด้วย (ตอนบอสไม่อยู่ไม่ต้อง)
  useEffect(() => {
    if (bossCdUntil <= Date.now() || bossActive) return;
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, [bossCdUntil, bossActive]);

  const placingSnowman = placing?.kind === "move" ? (snowmen.find((x) => x.id === placing.id) ?? null) : null;
  const moveProblem =
    placing?.kind === "move" && aim ? placeProblem(aim.x, aim.y, snowmen.filter((x) => x.id !== placing.id)) : null;
  const aimTargets = useMemo(
    () => (placing?.kind === "rocket" && aim ? rocketTargets(snowmen, aim, mine?.id) : []),
    [placing, aim, snowmen, mine],
  );
  const podiumOrder = [top3[1], top3[0], top3[2]];
  const podiumH = [52, 74, 38];

  return (
    <main className={`relative h-dvh overflow-hidden ${night ? "is-night" : ""}`}>
      {/* ---------- Header ---------- */}
      <header className="fixed inset-x-0 top-0 z-[65] flex items-center gap-2 px-3 py-2 sm:px-5">
        <div className="frost-pill flex min-w-0 items-center gap-2 rounded-2xl px-3 py-1.5">
          <span className="text-2xl">☃️</span>
          <div className="min-w-0 leading-tight">
            <h1 className="truncate font-display text-[15px] text-[var(--ink)] sm:text-lg">SEMed Snow Fest</h1>
            <p className="truncate text-[11px] text-slate-600">
              {snowmen.length} ตัว
              {milestone ? ` · อีก ${milestone.left} ตัวต้นไม้จะได้${milestone.label}` : " · ต้นคริสต์มาสเลเวลสูงสุดแล้ว 🎉"}
            </p>
          </div>
        </div>
        <div className="flex-1" />
        {(Object.keys(ITEM_INFO) as SantaItem[]).some((k) => inventory[k] > 0) && (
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
        <button onClick={() => setGallery({ startId: null })} className="frost-pill rounded-2xl p-2.5 text-[var(--ink)]" aria-label="อัลบั้มตุ๊กตา" title="อัลบั้มตุ๊กตา (ดูใกล้ๆ ทุกตัว)">
          <Images size={19} />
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
          {demo === null && (
            <button
              onClick={() => gotoDemo(30)}
              className="mt-2 block w-full rounded-xl bg-amber-200/70 px-3 py-1.5 font-semibold text-amber-950 hover:bg-amber-200"
            >
              🧪 ลองดูโหมดตัวอย่าง (ไม่ต้องต่อฐานข้อมูล)
            </button>
          )}
        </div>
      )}

      {demo !== null && (
        <div className="frost-pill fixed bottom-14 left-3 z-[66] flex flex-wrap items-center gap-1.5 rounded-2xl px-3 py-2 text-xs text-[var(--ink)] shadow-lg">
          <span className="font-semibold">🧪 โหมดตัวอย่าง · จำนวนตุ๊กตา</span>
          {DEMO_COUNTS.map((n) => (
            <button
              key={n}
              onClick={() => gotoDemo(n)}
              className={`rounded-lg px-2 py-1 font-semibold ${demo === n ? "bg-[var(--berry)] text-white" : "bg-white/70 hover:bg-white"}`}
            >
              {n}
            </button>
          ))}
          <button onClick={() => gotoDemo(null)} className="rounded-lg bg-white/70 px-2 py-1 hover:bg-white">
            ออก
          </button>
        </div>
      )}

      {/* ---------- โลก (เลื่อนซ้าย-ขวาได้) ---------- */}
      <div
        ref={worldRef}
        className="world-scroll absolute inset-0 isolate overflow-x-auto overflow-y-hidden"
      >
        <div className="relative h-full" style={{ width: "max(100vw, 1700px)" }}>
          <div className="absolute inset-0">
            <OfficeScene night={night} treeAnchorY={treeAnchorY} onBackdrop={setScene3d} onReady={onSceneReady} paused={sceneHidden} />
          </div>

          <div
            ref={yardRef}
            onClickCapture={pickSnowman}
            onPointerMove={(e) => {
              if (placing && !aim?.locked && e.pointerType === "mouse") setAim({ ...yardPoint(e.clientX, e.clientY), locked: false });
            }}
            className={`yard absolute inset-x-0 bottom-11 ${scene3d ? "yard-3d" : ""} ${placing ? "cursor-crosshair" : ""}`}
            style={{ top: "56%" }}
          >
            {/* ต้นคริสต์มาส */}
            <div
              className="absolute left-1/2"
              style={{ top: "46%", transform: `translate(-50%, -100%) scale(${1.05 * ys})`, transformOrigin: "50% 100%", zIndex: zOf(46) }}
            >
              <ChristmasTree count={snowmen.length} night={night} paused={sceneHidden} />
            </div>

            {/* โพเดียม Top 3 */}
            {top3.length > 0 && (
              <div
                className="absolute left-1/2 flex items-end gap-1"
                // ชิดขอบล่างติดแถบข่าว ใกล้จอที่สุด และขยายใหญ่กว่าตุ๊กตาบนลานให้เด่นแบบแท่นรับรางวัลจริง
                style={{ top: "100%", transform: `translate(-50%, -100%) scale(${1.7 * ys})`, transformOrigin: "50% 100%", zIndex: zOf(100) }}
              >
                {podiumOrder.map((s, i) => {
                  const rank = i === 1 ? 1 : i === 0 ? 2 : 3;
                  return (
                    <div key={i} className="podium-spot flex w-[96px] flex-col items-center">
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
                  champion={data?.champion?.snowman_id === s.id}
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
                  left: `${posOf(s).x}%`,
                  top: `${posOf(s).y}%`,
                  transform: "translate(-50%, -100%)",
                  // ตัวที่ยืนต่ำกว่า (ใกล้จอ) บังตัวที่อยู่สูงกว่า
                  zIndex: zOf(posOf(s).y),
                }}
              >
                <SnowmanSprite
                  s={s}
                  width={spriteWidth(s)}
                  onClick={() => setSelectedId(s.id)}
                  highlighted={highlight === s.id}
                  hit={hits[s.id]}
                  champion={data?.champion?.snowman_id === s.id}
                />
              </div>
            ))}

            {/* 🐕 หมาไอเนสวิ่งไปฉี่ (ฉาก 2D เท่านั้น · ฉาก 3D ใช้หมาดำในฉากแทน) */}
            {dogRun && !scene3d && (
              <motion.div
                key={dogRun.id}
                className="pointer-events-none absolute"
                style={{ zIndex: zOf(dogRun.to.y) + 1, x: "-50%", y: "-100%" }}
                initial={{ left: `${dogRun.from.x}%`, top: `${dogRun.from.y}%`, opacity: 0 }}
                animate={{ left: `${dogRun.to.x}%`, top: `${dogRun.to.y}%`, opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: dogRun.durationMs / 1000, ease: "easeInOut", opacity: { duration: 0.4 } }}
              >
                <div
                  className={dogRun.peeing ? "" : "dog-run"}
                  style={{
                    fontSize: SPRITE_BASE * ys * depthScale(dogRun.to.y) * (dogRun.big ? 0.75 : 0.55),
                    lineHeight: 1,
                    // อีโมจิหมาหันซ้าย: วิ่งไปทางขวาให้กลับด้าน · ฉี่ = เอียงยกขา
                    transform: `scaleX(${dogRun.to.x > dogRun.from.x ? -1 : 1}) rotate(${dogRun.peeing ? -14 : 0}deg)`,
                    transition: "transform .2s",
                  }}
                >
                  🐕
                </div>
                {dogRun.peeing && (
                  <span className="dog-pee absolute bottom-1 text-xl" style={{ [dogRun.to.x > dogRun.from.x ? "right" : "left"]: "-30%" }}>
                    💦
                  </span>
                )}
                {!dogRun.peeing && (
                  <span className="absolute -top-5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-white/90 px-2 py-0.5 text-[11px] font-bold text-[var(--ink)] shadow">
                    ไอเนส
                  </span>
                )}
              </motion.div>
            )}

            {/* เล็งจรวด: วงระเบิด + ดาเมจที่แต่ละตัวจะโดน */}
            {placing?.kind === "rocket" && aim && (
              <>
                <div
                  className={`rocket-aim pointer-events-none absolute rounded-[50%] border-[3px] border-dashed ${aim.locked ? "border-red-500 bg-red-500/20" : "border-red-400/80 bg-red-400/10"}`}
                  style={{
                    left: `${aim.x - ROCKET.rx}%`,
                    top: `${aim.y - ROCKET.ry}%`,
                    width: `${ROCKET.rx * 2}%`,
                    height: `${ROCKET.ry * 2}%`,
                    zIndex: 2500,
                  }}
                >
                  <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-2xl">🎯</span>
                </div>
                {aimTargets.map((t) => {
                  const sm = snowmen.find((x) => x.id === t.id);
                  if (!sm) return null;
                  // ตัวบนแท่น: วางป้ายที่ตัวจริงบนโพเดียม (ตำแหน่งบนจอต่างจากจุดยืนในลาน)
                  const p = top3Ids.has(sm.id) ? (podiumPoint(sm.id) ?? posOf(sm)) : posOf(sm);
                  return (
                    <span
                      key={t.id}
                      className="pointer-events-none absolute -translate-x-1/2 rounded-full bg-red-600 px-2 py-0.5 text-xs font-bold text-white shadow"
                      style={{ left: `${p.x}%`, top: `${p.y}%`, zIndex: 2501 }}
                    >
                      {sm.shields > 0 ? `🛡️×${sm.shields}` : `-${t.damage}`}
                    </span>
                  );
                })}
              </>
            )}

            {/* ย้ายที่ยืน: เงาตุ๊กตาที่จุดใหม่ */}
            {placingSnowman && aim && (
              <div
                className="pointer-events-none absolute"
                style={{ left: `${aim.x}%`, top: `${aim.y}%`, transform: "translate(-50%, -100%)", zIndex: 2500 }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={placingSnowman.image_url}
                  alt=""
                  draggable={false}
                  style={{ width: SPRITE_BASE * ys * depthScale(aim.y), opacity: 0.65 }}
                />
                <div
                  className={`mx-auto -mt-3 h-4 w-3/4 rounded-[50%] ${moveProblem ? "bg-red-500/50" : "bg-emerald-400/60"}`}
                />
              </div>
            )}

            {data && snowmen.length === 0 && (
              <button
                onClick={() => setStudioOpen(true)}
                className="frost absolute left-[28%] top-[45%] z-[2000] -translate-x-1/2 rounded-3xl px-6 py-4 text-center shadow-xl"
              >
                <div className="font-display text-lg text-[var(--ink)]">ลานยังว่างอยู่เลย!</div>
                <div className="text-sm text-slate-600">มาปั้นตุ๊กตาหิมะตัวแรกของบริษัทกัน ☃️</div>
              </button>
            )}
          </div>

        </div>
      </div>

      <Snowfall />
      <AnimatePresence>
        {booting && (
          <motion.div
            key="boot"
            className="fixed inset-0 z-[88] flex flex-col items-center justify-center gap-4 bg-gradient-to-b from-[#1b2d5c] via-[#3e5f9c] to-[#cfe3f5]"
            initial={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.6 } }}
            role="status"
            aria-live="polite"
          >
            <div className="boot-snowman text-7xl drop-shadow-[0_8px_16px_rgba(0,0,0,.3)]">☃️</div>
            <div className="font-display text-xl text-white [text-shadow:0_2px_6px_rgba(0,0,0,.35)]">กำลังเตรียมลานหิมะ…</div>
            <div className="flex gap-2" aria-hidden>
              {[0, 1, 2].map((i) => (
                <span key={i} className="boot-dot h-2.5 w-2.5 rounded-full bg-white" style={{ animationDelay: `${i * 0.18}s` }} />
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      {!booting && <Santa trigger={santaTrigger} onCatch={catchSanta} />}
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

      {/* 🐕‍🦺 บอสไอเนสร่างยักษ์ */}
      {boss && !booting && !placing && (
        <BossPanel
          boss={boss}
          now={serverNow}
          inventory={inventory}
          myTotal={bossMine.id === boss.id ? bossMine.total : 0}
          cooldownLeft={bossCdLeft}
          busy={busy}
          blocked={
            attackBlockOf(mine) === "no_snowman"
              ? "ปั้นตุ๊กตาของตัวเองก่อน ถึงจะมาช่วยตีบอสได้ ☃️"
              : attackBlockOf(mine) === "melted"
                ? "ตุ๊กตาของคุณละลายอยู่ คืนชีพก่อนถึงจะตีบอสได้ ⛄"
                : null
          }
          onAttack={(w) => void attackBoss(w)}
        />
      )}

      {/* แผงโหมดเลือกจุด */}
      {placing && (
        <div className="frost fixed left-1/2 top-16 z-[90] w-[min(94vw,460px)] -translate-x-1/2 rounded-2xl px-4 py-3 text-center shadow-xl">
          <p className="font-display text-[var(--ink)]">
            {placing.kind === "rocket" ? "🚀 เลือกจุดที่จะยิงจรวด" : "📍 เลือกที่ยืนใหม่"}
          </p>
          <p className="text-xs text-slate-600">
            {placing.kind === "rocket"
              ? aim?.locked
                ? aimTargets.length
                  ? `ในวงมี ${aimTargets.length} ตัว (ไม่โดนตุ๊กตาตัวเอง) · คลิกจุดอื่นเพื่อเปลี่ยนได้`
                  : "ในวงยังไม่มีใครเลย ลองเล็งใหม่ไหม?"
                : `แตะบนลาน · ทุกตัวในวงโดน -${ROCKET.edge} ถึง -${ROCKET.center} HP (สูงสุด ${ROCKET.maxTargets} ตัว)`
              : aim?.locked
                ? (moveProblem ?? "ตรงนี้ได้! กดยืนยันได้เลย")
                : top3Ids.has(placing.id)
                  ? "ตอนนี้ยืนบนแท่น Top 3 อยู่ ที่ยืนใหม่จะใช้ตอนลงจากแท่น · แตะบนลานเพื่อเลือก"
                  : "แตะบนลานตรงที่อยากให้ตุ๊กตาไปยืน · ย้ายได้ทุก 10 นาที"}
          </p>
          <div className="mt-2 flex justify-center gap-2">
            <button onClick={cancelPlacing} className="btn-soft px-4 py-1.5">
              ยกเลิก
            </button>
            <button
              disabled={!aim?.locked || busy || (placing.kind === "move" && !!moveProblem)}
              onClick={() => {
                if (!aim) return;
                if (placing.kind === "rocket") void fireRocket(aim.x, aim.y);
                else void moveSnowman(placing.id, aim.x, aim.y);
              }}
              className="rounded-xl bg-[var(--berry)] px-4 py-1.5 font-display text-white shadow transition hover:brightness-110 disabled:opacity-45"
            >
              {placing.kind === "rocket" ? "🚀 ยิงเลย!" : "ย้ายมาที่นี่"}
            </button>
          </div>
        </div>
      )}

      {/* ปุ่มยิงจรวด (มีจรวดในกระเป๋า) */}
      {inventory.rocket > 0 && !placing && !booting && (
        <button
          onClick={startRocket}
          className="fixed bottom-14 right-3 z-[66] flex items-center gap-1.5 rounded-2xl bg-[var(--berry)] px-3.5 py-2.5 font-display text-white shadow-lg transition hover:brightness-110 active:scale-95"
        >
          🚀 ยิงจรวด ×{inventory.rocket}
        </button>
      )}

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
            liked={likedIds.includes(selected.id)}
            onLike={() => like(selected)}
            onUnlike={() => unlike(selected)}
            onAttack={(w) => attack(selected, w)}
            onRevive={(pin) => revive(selected, pin)}
            onReviveStart={() => reviveStart(selected)}
            onReviveGame={() => revive(selected, undefined, true)}
            onShield={() => applyShield(selected)}
            onHeal={() => heal(selected)}
            onRevenge={() => revenge(selected)}
            attackBlock={attackBlockOf(mine)}
            onFixAttackBlock={() => {
              setSelectedId(null);
              if (mine) {
                scrollToSnowman(mine.id);
                setTimeout(() => setSelectedId(mine.id), 500);
              } else setStudioOpen(true);
            }}
            onMove={() => {
              setSelectedId(null);
              setAim(null);
              setPlacing({ kind: "move", id: selected.id });
            }}
            onZoom={() => {
              setSelectedId(null);
              setGallery({ startId: selected.id });
            }}
            onEdit={() => {
              setSelectedId(null);
              setEditingId(selected.id);
              setStudioOpen(true);
            }}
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
            key={editingId ?? "new"}
            identity={identity}
            editing={editingId ? (snowmen.find((s) => s.id === editingId) ?? null) : null}
            onClose={() => {
              setStudioOpen(false);
              setEditingId(null);
            }}
            onIdentityChange={(i) => {
              saveIdentity(i);
              identityRef.current = i;
              setIdentity(i);
            }}
            onCreated={() => {
              setStudioOpen(false);
              scrollToMineNext.current = true;
              if (editingId) {
                setEditingId(null);
                showToast("✏️ บันทึกการแก้ไขแล้ว!", "ok");
              } else {
                showToast("☃️ ตุ๊กตาของคุณไปยืนหน้าตึกแล้ว!", "boom");
                setSantaTrigger((t) => t + 1);
              }
              void refresh();
            }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {gallery && (
          <SnowmanGallery
            snowmen={snowmen}
            top3Ids={top3.map((t) => t.id)}
            startId={gallery.startId}
            onClose={() => setGallery(null)}
            onOpenCard={(id) => {
              setGallery(null);
              setSelectedId(id);
            }}
            onGoTo={(id) => {
              setGallery(null);
              scrollToSnowman(id);
              setHighlight(id);
              setTimeout(() => setHighlight(null), 3500);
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
