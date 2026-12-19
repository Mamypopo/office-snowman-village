/**
 * โหมดตัวอย่าง (?demo หรือ ?demo=จำนวนตุ๊กตา)
 * จำลอง API ทั้งหมดไว้ในหน่วยความจำของเบราว์เซอร์ ไม่ต้องต่อ Supabase / Redis
 * รีเฟรชหน้าเมื่อไหร่ ข้อมูลจะสุ่มใหม่ทั้งหมด
 */
import { ATTACK_COOLDOWN_SEC, DOG, dogTicker, type DogState, EMPTY_INVENTORY, ITEM_INFO, MAX_SHIELDS, MITTEN_HEAL, MOVE_COOLDOWN_SEC, pickPosition, PIERCE_WEAPONS, placeProblem, REVIVE_MIN_MS, rocketTargets, rollSantaBag, santaTicker, WEAPON_DAMAGE } from "./constants";
import type { BossEvent, FxEvent, Inventory, PublicSnowman, SantaItem, VillageResponse, WeaponType } from "./types";
import { BOSS, BOSS_WEAPONS, bossBaseDamage, bossMaxHp, bossMultiplier, bossPool, bossRewards, bossTicker, buttWindow, type BossState, type BossWeapon } from "./boss";

const DEMO_KEY = "osv_demo";
const demoLayers = new Map<string, string>();
/** URL ไฟล์ชิ้นส่วนของรูปในโหมดตัวอย่าง (ไม่มี = null) */
export const demoLayersUrl = (imageUrl: string) => demoLayers.get(imageUrl) ?? null;
export const DEMO_COUNTS = [5, 12, 30, 55] as const;
const DEFAULT_COUNT = 30;

/** อ่านโหมดตัวอย่างจาก URL (จำไว้ใน sessionStorage ระหว่างเปิดแท็บนี้) */
export function demoCount(): number | null {
  if (typeof window === "undefined") return null;
  const qs = new URLSearchParams(window.location.search);
  if (qs.has("demo")) {
    const v = qs.get("demo");
    if (v === "0" || v === "off") {
      sessionStorage.removeItem(DEMO_KEY);
      return null;
    }
    const n = Math.min(80, Math.max(0, Number(v) || DEFAULT_COUNT));
    sessionStorage.setItem(DEMO_KEY, String(n));
    return n;
  }
  const saved = sessionStorage.getItem(DEMO_KEY);
  return saved === null ? null : Number(saved);
}

export function isDemo() {
  return demoCount() !== null;
}

/** สลับไปโหมดตัวอย่างด้วยจำนวนตุ๊กตาที่กำหนด (null = ออกจากโหมดตัวอย่าง) */
export function gotoDemo(count: number | null) {
  const url = new URL(window.location.href);
  url.searchParams.set("demo", count === null ? "off" : String(count));
  window.location.href = url.toString();
}

/* ------------------------------------------------------------------ */
/* วาดรูปตุ๊กตาหิมะตัวอย่าง (แทนรูปที่ผู้เล่นปั้นเองใน Studio)            */
/* ------------------------------------------------------------------ */

function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function snowBall(g: CanvasRenderingContext2D, x: number, y: number, r: number) {
  // เงาฟ้าอ่อนด้านล่าง + ขาวสว่างด้านบน ให้ดูนูน (เหมือนแปรงใน Studio)
  const grad = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  grad.addColorStop(0, "#ffffff");
  grad.addColorStop(0.65, "#f1f7fd");
  grad.addColorStop(1, "#c4dbf0");
  g.fillStyle = grad;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
}

function drawSnowman(seed: number): string {
  const r = rng(seed * 7919 + 13);
  const c = document.createElement("canvas");
  c.width = 300;
  c.height = 360;
  const g = c.getContext("2d")!;
  const pick = <T,>(a: readonly T[]) => a[Math.floor(r() * a.length)];

  const three = r() > 0.45;
  const balls: [number, number][] = three
    ? [[300, 74], [212, 56], [138, 44]]
    : [[288, 84], [180, 58]];
  const sway = (r() - 0.5) * 14;
  balls.forEach(([y, rad], i) => snowBall(g, 150 + sway * (i / balls.length), y, rad));
  const [hy, hr] = balls[balls.length - 1];
  const hx = 150 + sway * ((balls.length - 1) / balls.length);

  // ผ้าพันคอ
  const scarf = pick(["#d62f43", "#2f7de0", "#2f9e64", "#f2a531", "#9b5de5", "#ff6fa8"]);
  if (r() > 0.2) {
    g.fillStyle = scarf;
    g.beginPath();
    g.ellipse(hx, hy + hr * 0.9, hr * 0.95, hr * 0.22, 0, 0, Math.PI * 2);
    g.fill();
    g.fillRect(hx + hr * 0.25, hy + hr * 0.9, hr * 0.32, hr * 0.95);
  }

  // ตา + ปาก + จมูกแครอท
  g.fillStyle = "#1f2330";
  const eyeY = hy - hr * 0.18;
  const cute = r() > 0.5;
  for (const dx of [-0.36, 0.36]) {
    g.beginPath();
    g.arc(hx + hr * dx, eyeY, hr * (cute ? 0.13 : 0.09), 0, Math.PI * 2);
    g.fill();
    if (cute) {
      g.fillStyle = "#fff";
      g.beginPath();
      g.arc(hx + hr * dx - 2, eyeY - 3, hr * 0.045, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#1f2330";
    }
  }
  for (let i = -2; i <= 2; i++) {
    g.beginPath();
    g.arc(hx + i * hr * 0.17, hy + hr * 0.42 + Math.abs(i) * -hr * 0.06, hr * 0.05, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = "#f07a1a";
  g.beginPath();
  g.moveTo(hx - 2, hy + 2);
  g.lineTo(hx + hr * 0.75, hy + hr * 0.15);
  g.lineTo(hx - 2, hy + hr * 0.24);
  g.closePath();
  g.fill();

  // แก้มชมพู
  if (cute) {
    g.fillStyle = "rgba(255,120,150,0.35)";
    for (const dx of [-0.55, 0.55]) {
      g.beginPath();
      g.ellipse(hx + hr * dx, hy + hr * 0.2, hr * 0.14, hr * 0.08, 0, 0, Math.PI * 2);
      g.fill();
    }
  }

  // กระดุม
  g.fillStyle = "#2b2f3d";
  const [by, br] = balls[balls.length - 2];
  for (let i = -1; i <= 1; i++) {
    g.beginPath();
    g.arc(150 + sway * 0.3, by + i * br * 0.4, br * 0.08, 0, Math.PI * 2);
    g.fill();
  }

  // หมวก
  const hat = pick(["santa", "beanie", "top", "none", "antlers"] as const);
  const top = hy - hr;
  if (hat === "santa") {
    g.fillStyle = "#d62f43";
    g.beginPath();
    g.moveTo(hx - hr * 0.9, top + hr * 0.32);
    g.quadraticCurveTo(hx + hr * 0.2, top - hr * 1.4, hx + hr * 1.1, top - hr * 0.2);
    g.lineTo(hx + hr * 0.9, top + hr * 0.32);
    g.closePath();
    g.fill();
    g.fillStyle = "#fff";
    g.fillRect(hx - hr, top + hr * 0.18, hr * 2, hr * 0.3);
    g.beginPath();
    g.arc(hx + hr * 1.1, top - hr * 0.2, hr * 0.2, 0, Math.PI * 2);
    g.fill();
  } else if (hat === "beanie") {
    g.fillStyle = scarf;
    g.beginPath();
    g.ellipse(hx, top + hr * 0.25, hr * 0.85, hr * 0.62, 0, Math.PI, 0);
    g.fill();
    g.fillStyle = "#fff";
    g.fillRect(hx - hr * 0.88, top + hr * 0.18, hr * 1.76, hr * 0.24);
    g.beginPath();
    g.arc(hx, top - hr * 0.42, hr * 0.2, 0, Math.PI * 2);
    g.fill();
  } else if (hat === "top") {
    g.fillStyle = "#23263a";
    g.fillRect(hx - hr * 0.95, top + hr * 0.1, hr * 1.9, hr * 0.18);
    g.fillRect(hx - hr * 0.6, top - hr * 0.85, hr * 1.2, hr * 1.0);
    g.fillStyle = "#d62f43";
    g.fillRect(hx - hr * 0.6, top - hr * 0.05, hr * 1.2, hr * 0.15);
  } else if (hat === "antlers") {
    g.strokeStyle = "#8a5a3a";
    g.lineWidth = 7;
    g.lineCap = "round";
    for (const s of [-1, 1]) {
      g.beginPath();
      g.moveTo(hx + s * hr * 0.45, top + hr * 0.15);
      g.lineTo(hx + s * hr * 0.75, top - hr * 0.75);
      g.moveTo(hx + s * hr * 0.62, top - hr * 0.35);
      g.lineTo(hx + s * hr * 1.05, top - hr * 0.55);
      g.stroke();
    }
  }

  // แขนกิ่งไม้
  if (r() > 0.25) {
    g.strokeStyle = "#6b4428";
    g.lineWidth = 5;
    g.lineCap = "round";
    const ay = by - br * 0.2;
    for (const s of [-1, 1]) {
      g.beginPath();
      g.moveTo(150 + s * br * 0.85, ay);
      g.lineTo(150 + s * br * 1.75, ay - br * (0.5 + r() * 0.5));
      g.stroke();
    }
  }
  return c.toDataURL("image/png");
}

/* ------------------------------------------------------------------ */
/* ฐานข้อมูลจำลอง                                                       */
/* ------------------------------------------------------------------ */

type Row = Omit<PublicSnowman, "is_mine" | "revenge_target_id"> & {
  owner_uuid: string;
  last_attacker_uuid: string | null;
  pin_code: string;
};

const NAMES = [
  "เจ", "ฝน", "บอส", "มายด์", "ต้น", "แพร", "นัท", "กอล์ฟ", "เมย์", "ปอนด์", "ข้าวหอม", "ไผ่", "โอ๊ต", "แนน", "บีม",
  "ฟ้า", "ตาล", "พลอย", "เก่ง", "มิว", "ป๊อป", "อาร์ม", "ใบเตย", "ภูมิ", "จูน", "ก้อง", "ปุ๊ก", "แบงค์", "ออม", "ฟิล์ม",
];
const DEPTS = ["IT", "HR", "บัญชี", "การตลาด", "ฝ่ายขาย", "จัดซื้อ", "พยาบาล", "เภสัช", "แล็บ", "ธุรการ"];
const SNOWMAN_NAMES = [
  "น้องหิมะ", "ลุงฟรอสตี้", "เจ้าก้อนกลม", "สโนว์บอส", "ไอติมเดินได้", "หนุ่มแครอท", "ป้าเกล็ดน้ำแข็ง", "ซุปเปอร์ฟรีซ",
  "หิมะน้อยคอยรัก", "มิสเตอร์ชิล", "เบบี้สโนว์", "ก้อนเมฆตกพื้น", "จอมเย็นชา", "ตุ๊กตาโอทีหนัก", "ซานต้าตัวปลอม",
];
const WISHES = [
  "ขอให้ปีหน้าโบนัสออกเต็ม!", "ขอให้ระบบไม่ล่มช่วงปีใหม่", "อยากได้วันหยุดยาวๆ", "ขอให้ทุกคนสุขภาพแข็งแรง",
  "ขอให้กาแฟในออฟฟิศไม่หมด", "ปีหน้าขอทีมน่ารักแบบนี้อีก", "ขอให้ OT น้อยลงหน่อยนะ", "อยากได้คีย์บอร์ดใหม่",
  "ขอให้ลูกค้าใจดีทุกคน", "ขอให้ถูกหวยรางวัลที่ 1 🤞",
];

const demoReviveStart = new Map<string, number>();
const demoMoveCooldown = new Map<string, number>();
/** หมาไอเนสในโหมดตัวอย่าง: ออกถี่กว่าของจริง (ทุก 90 วินาที) ให้คนลองเล่นได้เห็น */
const DEMO_DOG_INTERVAL = 90_000;
let demoDog: DogState | null = null;

function demoDogTick() {
  const now = Date.now();
  const st = demoDog;
  if (st?.phase === "run" && now >= st.strike_at) {
    const t = state.rows.find((r) => r.id === st.target_id);
    let result: DogState["result"] = "MISSED";
    if (t && t.status === "ALIVE") {
      if (t.shields > 0) {
        t.shields -= 1;
        t.has_shield = t.shields > 0;
        result = "SHIELD_BROKEN";
      } else {
        t.hp = Math.max(0, t.hp - DOG.damage);
        t.last_attacker_name = DOG.name;
        t.last_attacker_uuid = DOG.uuid;
        if (t.hp === 0) {
          t.status = "MELTED";
          t.times_melted += 1;
          result = "MELTED";
        } else result = "HIT";
      }
    }
    demoDog = { ...st, phase: "done", result, hp: t?.hp, shields: t?.shields };
    pushTicker(dogTicker("done", st.target_owner, result));
  } else if (!st) {
    // เปิดหน้ามา 15 วินาทีหมาค่อยออกรอบแรก (ให้หน้าโหลดเสร็จก่อน)
    demoDog = { id: "idle", target_id: "", target_owner: "", phase: "done", strike_at: 0, next_at: now + 15_000 };
  } else if (st.phase === "done" && now >= st.next_at) {
    const alive = state.rows.filter((r) => r.status === "ALIVE");
    const pool = alive.length > 1 ? alive.filter((r) => r.id !== st.target_id) : alive;
    const target = pool[Math.floor(Math.random() * pool.length)];
    if (!target) return;
    demoDog = {
      id: uid(),
      target_id: target.id,
      target_owner: target.owner_name,
      phase: "run",
      strike_at: now + DOG.runMs,
      next_at: now + DOG.runMs + DEMO_DOG_INTERVAL,
    };
    pushTicker(dogTicker("run", target.owner_name));
  }
}

const state = {
  ready: false,
  rows: [] as Row[],
  ticker: [] as string[],
  inventory: new Map<string, Inventory>(),
  cooldown: new Map<string, number>(),
  santaClaim: new Map<string, number>(),
  likes: new Set<string>(),
};

const uid = () => crypto.randomUUID?.() ?? `${Date.now()}-${Math.random()}`.replace(".", "");

function pushTicker(msg: string) {
  state.ticker.unshift(msg);
  state.ticker.length = Math.min(state.ticker.length, 15);
}

const demoFx: FxEvent[] = [];
function pushFx(ev: Omit<FxEvent, "id" | "at">) {
  demoFx.unshift({ id: uid().slice(0, 8), at: Date.now(), ...ev });
  demoFx.length = Math.min(demoFx.length, 20);
}
const snowmanOf = (uuid: string) => state.rows.find((r) => r.owner_uuid === uuid)?.id ?? null;

/* ---------- 🐕‍🦺 บอสในโหมดตัวอย่าง: โผล่ 20 วิหลังเปิดหน้า อยู่ 8 นาที บอทช่วยตีด้วย ---------- */
let demoBoss: BossState | null = null;
let demoBossHp = 0;
const demoBossDmg = new Map<string, { name: string; dmg: number }>();
const demoBossRecent = new Map<string, number>();
let demoChicken: { by: string; until: number } | null = null;
const demoBossRewards = new Map<string, unknown>();
const demoBossCd = new Map<string, number>();
let demoChampion: { snowman_id: string | null; name: string } | null = null;
let demoBossFirst = 0;

function demoBossPee(n: number) {
  const alive = state.rows.filter((r) => r.status === "ALIVE");
  const names: string[] = [];
  for (let i = 0; i < n && alive.length; i++) {
    const t = alive.splice(Math.floor(Math.random() * alive.length), 1)[0];
    let r: "SHIELD_BROKEN" | "HIT" | "MELTED";
    if (t.shields > 0) {
      t.shields -= 1;
      t.has_shield = t.shields > 0;
      r = "SHIELD_BROKEN";
    } else {
      t.hp = Math.max(0, t.hp - BOSS.peeDamage);
      t.last_attacker_name = BOSS.name;
      t.last_attacker_uuid = DOG.uuid;
      if (t.hp === 0) {
        t.status = "MELTED";
        t.times_melted += 1;
        r = "MELTED";
      } else r = "HIT";
    }
    names.push(t.owner_name);
    pushFx({ by: BOSS.name, from: "boss", to: t.id, w: "pee", r, d: BOSS.peeDamage });
  }
  return names;
}

function demoBossFinish(outcome: "won" | "fled", lastHit?: { uuid: string; name: string }) {
  const st = demoBoss;
  if (!st || st.phase !== "active") return;
  if (outcome === "fled") {
    const v = demoBossPee(BOSS.flee.victims);
    demoBoss = { ...st, phase: "fled", ended_at: Date.now() };
    pushTicker(bossTicker("fled", v.join(", ")));
    return;
  }
  const players = [...demoBossDmg].map(([key, v]) => ({ key, name: v.name, dmg: v.dmg }));
  const { rewards, champion } = bossRewards(players, lastHit?.uuid ?? null, st.pool ?? 5, st.max_hp);
  for (const [uuid, rw] of rewards) {
    for (const it of rw.items) inv(uuid)[it] += 1;
    demoBossRewards.set(`${st.id}:${uuid}`, rw);
  }
  const champ = champion ? { name: champion.name, snowman_id: snowmanOf(champion.key), dmg: champion.dmg } : null;
  if (champ) demoChampion = { name: champ.name, snowman_id: champ.snowman_id };
  demoBoss = { ...st, phase: "won", ended_at: Date.now(), champion: champ, last_hit: lastHit?.name ?? null };
  pushTicker(bossTicker("won", lastHit?.name ?? "?", champ ? `${champ.name} (${champ.dmg.toLocaleString()} ดาเมจ)` : "-"));
}

function demoBossHit(uuid: string, name: string, weapon: Exclude<BossWeapon, "chicken">) {
  const st = demoBoss!;
  const now = Date.now();
  demoBossRecent.set(uuid, now);
  for (const [k, t] of demoBossRecent) if (t < now - BOSS.combo.windowMs) demoBossRecent.delete(k);
  const people = demoBossRecent.size;
  const { mult, tags } = bossMultiplier({ butt: buttWindow(st.started_at, now).active, chicken: !!demoChicken && demoChicken.until > now, combo: people });
  const damage = Math.round(bossBaseDamage(weapon) * mult);
  const prev = demoBossHp;
  demoBossHp -= damage;
  const me = demoBossDmg.get(uuid) ?? { name, dmg: 0 };
  me.dmg += damage;
  demoBossDmg.set(uuid, me);
  pushFx({ by: name, from: snowmanOf(uuid), to: "boss", w: weapon, d: damage, mult });
  if (demoBossHp > 0 && prev > st.max_hp / 2 && demoBossHp <= st.max_hp / 2 && !st.raged) {
    demoBoss = { ...st, raged: true };
    pushTicker(bossTicker("rage", demoBossPee(BOSS.rage.victims).join(", ")));
  }
  let killed = false;
  if (demoBossHp <= 0 && prev > 0) {
    killed = true;
    demoBossFinish("won", { uuid, name });
  }
  return { damage, mult, tags, hp: Math.max(0, demoBossHp), max_hp: st.max_hp, my_total: me.dmg, killed };
}

function demoBossTick() {
  const now = Date.now();
  if (!demoBossFirst) demoBossFirst = now + 20_000;
  if (demoBoss?.phase === "active" && now >= demoBoss.ends_at) demoBossFinish("fled");
  if (!demoBoss && now >= demoBossFirst) {
    const alive = state.rows.filter((r) => r.status === "ALIVE").length;
    // โหมดตัวอย่าง: เลือดน้อยกว่าของจริง 5 เท่า ให้ลองตีจนจบได้
    const max = Math.round(bossMaxHp(alive) / 5);
    demoBoss = { id: `demo@${now}`, phase: "active", max_hp: max, pool: bossPool(alive), started_at: now, ends_at: now + 8 * 60_000 };
    demoBossHp = max;
    demoBossDmg.clear();
    demoBossRecent.clear();
    demoChicken = null;
    pushTicker(bossTicker("spawn", max.toLocaleString()));
  }
  // บอทช่วยตีบอส
  if (demoBoss?.phase === "active" && Math.random() < 0.5) {
    const bots = state.rows.filter((r) => r.status === "ALIVE");
    const b = bots[Math.floor(Math.random() * bots.length)];
    if (b) demoBossHit(b.owner_uuid, b.owner_name, Math.random() < 0.15 ? "hairdryer" : "snowball");
  }
}

function demoBossEvent(): BossEvent | null {
  const st = demoBoss;
  if (!st) return null;
  if (st.phase !== "active" && Date.now() - (st.ended_at ?? 0) > 10 * 60_000) return null;
  const now = Date.now();
  for (const [k, t] of demoBossRecent) if (t < now - BOSS.combo.windowMs) demoBossRecent.delete(k);
  return {
    id: st.id,
    phase: st.phase,
    hp: st.phase === "won" ? 0 : Math.max(0, demoBossHp),
    max_hp: st.max_hp,
    started_at: st.started_at,
    ends_at: st.ends_at,
    ended_at: st.ended_at,
    chicken: demoChicken && demoChicken.until > now ? demoChicken : null,
    combo: demoBossRecent.size >= BOSS.combo.people ? demoBossRecent.size : 0,
    raged: !!st.raged,
    top: [...demoBossDmg.values()].sort((a, b) => b.dmg - a.dmg).slice(0, 5).map((v) => ({ name: v.name, dmg: v.dmg })),
    champion: st.champion ?? null,
    last_hit: st.last_hit ?? null,
  };
}

/** ขึ้นแท่น Top 3 เป็นแค่เกียรติยศ: ทุกตัว 100 HP เท่ากัน (ไม่มีโบนัสเลือด/ฮีล) */
function refreshTop3() {
  for (const s of state.rows) {
    if (s.max_hp !== 100) {
      s.max_hp = 100;
      s.hp = Math.min(s.hp, 100);
    }
  }
}

function seed() {
  if (state.ready) return;
  state.ready = true;
  const count = demoCount() ?? DEFAULT_COUNT;
  const rand = rng(20261225);
  const now = Date.now();
  for (let i = 0; i < count; i++) {
    const name = NAMES[i % NAMES.length] + (i >= NAMES.length ? ` ${Math.floor(i / NAMES.length) + 1}` : "");
    state.rows.push({
      id: uid(),
      owner_uuid: uid(),
      owner_name: name,
      department: DEPTS[Math.floor(rand() * DEPTS.length)],
      snowman_name: SNOWMAN_NAMES[Math.floor(rand() * SNOWMAN_NAMES.length)],
      wish_message: WISHES[Math.floor(rand() * WISHES.length)],
      pin_code: "1234",
      image_url: drawSnowman(i + 1),
      ...pickPosition(state.rows, rand),
      hp: 100,
      max_hp: 100,
      ...(rand() > 0.75 ? { has_shield: true, shields: 1 } : { has_shield: false, shields: 0 }),
      status: "ALIVE",
      last_attacker_name: null,
      last_attacker_uuid: null,
      likes_count: Math.floor(rand() ** 2.2 * 40),
      destroyed_count: 0,
      times_melted: Math.floor(rand() ** 3 * 5),
      created_at: new Date(now - (count - i) * 3_600_000).toISOString(),
    });
  }
  // สภาพความเสียหายต่างๆ ให้เห็นครบ: ร่อแร่ / ละลาย (พร้อมชื่อคนทำลาย)
  state.rows.forEach((s, i) => {
    const roll = rand();
    const attacker = state.rows[(i + 1 + Math.floor(rand() * (state.rows.length - 1))) % state.rows.length];
    if (!attacker || attacker.id === s.id) return;
    if (roll < 0.18) {
      s.hp = 0;
      s.status = "MELTED";
      s.has_shield = false;
      s.shields = 0;
      s.times_melted += 1;
      s.last_attacker_name = attacker.owner_name;
      s.last_attacker_uuid = attacker.owner_uuid;
      attacker.destroyed_count += 1;
    } else if (roll < 0.4) {
      s.hp = 20 + Math.floor(rand() * 4) * 10;
      s.last_attacker_name = attacker.owner_name;
      s.last_attacker_uuid = attacker.owner_uuid;
    }
  });
  refreshTop3();

  const r0 = state.rows;
  if (r0.length >= 3) {
    pushTicker(`🎅 ${r0[2].owner_name} คว้าซานต้าทัน ได้ 💨 ไดร์เป่าผม!`);
    pushTicker(`🛡️ ${r0[0].owner_name} ปาใส่ตุ๊กตาของ ${r0[1].owner_name} แต่โดนโล่น้ำแข็งกันไว้ โล่แตกกระจาย!`);
    const melted = r0.find((s) => s.status === "MELTED");
    if (melted) pushTicker(`🚨 ${melted.last_attacker_name} เอาถังน้ำร้อนสาดตุ๊กตาของ ${melted.owner_name} ละลายคาหน้าตึก!`);
  }
  pushTicker("🧪 โหมดตัวอย่าง: ข้อมูลทั้งหมดเป็นของสมมติ ไม่ได้บันทึกจริง");
}

/** บอทในหมู่บ้านขยับบ้าง ให้ฉากดูมีชีวิต (ไลก์ / ปาหิมะ / กู้ชีพ) */
function botTick() {
  const alive = state.rows.filter((s) => s.status === "ALIVE");
  if (state.rows.length < 2 || Math.random() > 0.55) return;
  const a = state.rows[Math.floor(Math.random() * state.rows.length)];
  const roll = Math.random();
  if (roll < 0.4) {
    const t = state.rows[Math.floor(Math.random() * state.rows.length)];
    if (t.id !== a.id) {
      t.likes_count += 1;
      refreshTop3();
    }
  } else if (roll < 0.85 && alive.length) {
    const t = alive[Math.floor(Math.random() * alive.length)];
    if (t.owner_uuid !== a.owner_uuid) {
      const res = applyAttack(t, "snowball", a.owner_uuid, a.owner_name);
      const msg = tickerFor(a.owner_name, "snowball", res.result, t, res.hp);
      if (msg) pushTicker(msg);
      pushFx({ by: a.owner_name, from: a.id, to: t.id, w: "snowball", r: res.result, d: WEAPON_DAMAGE.snowball });
    }
  } else {
    const m = state.rows.find((s) => s.status === "MELTED");
    if (m) {
      m.status = "ALIVE";
      m.hp = m.max_hp;
      pushTicker(`✨ ${m.owner_name} ปั้น "${m.snowman_name}" คืนชีพแล้ว! ระวังโดนเอาคืนนะ!`);
    }
  }
}

function applyAttack(s: Row, weapon: WeaponType, attackerUuid: string, attackerName: string) {
  if (s.shields > 0 && !PIERCE_WEAPONS.includes(weapon)) {
    s.shields -= 1;
    s.has_shield = s.shields > 0;
    return { result: "SHIELD_BROKEN" as const, hp: s.hp, shields: s.shields };
  }
  // คบเพลิง: เผาโล่ทิ้งทุกชั้น แล้วโดนเนื้อเต็มๆ
  const burned = PIERCE_WEAPONS.includes(weapon) ? s.shields : 0;
  s.shields -= burned;
  s.has_shield = s.shields > 0;
  s.hp = Math.max(s.hp - WEAPON_DAMAGE[weapon], 0);
  s.last_attacker_name = attackerName;
  s.last_attacker_uuid = attackerUuid;
  if (s.hp === 0) {
    s.status = "MELTED";
    s.times_melted += 1;
    const atk = state.rows.find((x) => x.owner_uuid === attackerUuid);
    if (atk) atk.destroyed_count += 1;
    return { result: "MELTED" as const, hp: 0, shields: s.shields, burned };
  }
  return { result: "HIT" as const, hp: s.hp, shields: s.shields, burned };
}

/** แถบข่าวลงแค่ตอนละลาย (การปาทั่วไปทุกคนเห็นเป็นแอนิเมชันบนลานแล้ว) */
function tickerFor(attacker: string, weapon: WeaponType, result: string, s: Row, _hp: number, burned = 0) {
  const victim = `ตุ๊กตาของ ${s.owner_name}`;
  if (result === "MELTED") {
    if (weapon === "fire") return `🔥 ${attacker} เอาคบเพลิงลน${victim}${burned ? ` เผาโล่ ${burned} ชั้นวอดวาย` : ""} ละลายคาที่!`;
    if (weapon === "hot_water") return `🚨 ${attacker} เอาถังน้ำร้อนสาด${victim} ละลายคาหน้าตึก!`;
    if (weapon === "hairdryer") return `🚨 ${attacker} เอาไดร์เป่า${victim} จนละลายเป็นแอ่งน้ำ!`;
    return `🚨 ${attacker} ปาหิมะถล่ม${victim} พังยับเยิน!`;
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* Router จำลอง (รูปแบบ response เหมือน API Route จริงทุกตัว)            */
/* ------------------------------------------------------------------ */

class DemoError extends Error {
  constructor(
    message: string,
    public status: number,
    public data: Record<string, unknown> = {},
  ) {
    super(message);
  }
}
const fail = (error: string, status: number, extra: Record<string, unknown> = {}): never => {
  throw new DemoError(error, status, { error, ...extra });
};

/** ต้องมีตุ๊กตาที่ยังยืนอยู่ถึงจะโจมตีได้ (เหมือน attackerProblem ฝั่งเซิร์ฟเวอร์) */
function gateAttacker(uuid: string): Row {
  const mine = state.rows.find((r) => r.owner_uuid === uuid);
  if (!mine) return fail("ปั้นตุ๊กตาของตัวเองก่อน ถึงจะออกไปปาคนอื่นได้ ☃️", 403, { reason: "no_snowman" });
  if (mine.status === "MELTED")
    fail("ตุ๊กตาของคุณละลายอยู่ ซ้อนก้อนหิมะคืนชีพก่อน ถึงจะออกไปปาได้ ⛄", 403, { reason: "melted" });
  return mine;
}

const inv = (uuid: string) => {
  if (!state.inventory.has(uuid)) state.inventory.set(uuid, { ...EMPTY_INVENTORY });
  return state.inventory.get(uuid)!;
};

async function route(path: string, init: (RequestInit & { json?: unknown }) | undefined): Promise<unknown> {
  seed();
  const url = new URL(path, "http://demo.local");
  const body = (init?.json ?? {}) as Record<string, string>;
  const find = (id: string) => state.rows.find((s) => s.id === id) ?? fail("ไม่พบตุ๊กตาตัวนี้", 404);

  if (url.pathname === "/api/village") {
    botTick();
    demoDogTick();
    demoBossTick();
    const player = url.searchParams.get("player") ?? "";
    const byOwner = new Map(state.rows.map((r) => [r.owner_uuid, r.id]));
    const snowmen: PublicSnowman[] = state.rows.map(({ owner_uuid, last_attacker_uuid, pin_code: _pin, ...rest }) => ({
      ...rest,
      is_mine: !!player && owner_uuid === player,
      revenge_target_id: last_attacker_uuid ? (byOwner.get(last_attacker_uuid) ?? null) : null,
    }));
    const d = demoDog;
    const res: VillageResponse = {
      snowmen: structuredClone(snowmen),
      ticker: [...state.ticker],
      inventory: { ...inv(player) },
      dog: d && d.target_id ? { id: d.id, target_id: d.target_id, target_owner: d.target_owner, phase: d.phase, strike_at: d.strike_at, result: d.result, hp: d.hp, shields: d.shields } : null,
      server_now: Date.now(),
      fx: structuredClone(demoFx),
      boss: demoBossEvent(),
      champion: demoChampion,
    };
    return res;
  }

  /** โหมดตัวอย่าง: เก็บไฟล์ชิ้นส่วนคู่กับ blob URL ของรูป */
  const keepLayers = (imageUrl: string, fd: FormData) => {
    const l = fd.get("layers");
    if (l instanceof Blob && l.size > 0) demoLayers.set(imageUrl, URL.createObjectURL(l));
  };

  if (url.pathname === "/api/snowmen" && init?.method === "POST") {
    const fd = init.body as FormData;
    const get = (k: string) => String(fd.get(k) ?? "").trim();
    const owner_uuid = get("owner_uuid");
    if (state.rows.some((s) => s.owner_uuid === owner_uuid)) fail("คุณปั้นตุ๊กตาหิมะไปแล้ว (1 คน 1 ตัว)", 409);
    if (!/^\d{4}$/.test(get("pin_code"))) fail("PIN ต้องเป็นตัวเลข 4 หลัก", 400);
    const image = fd.get("image");
    if (!(image instanceof Blob)) fail("ไม่พบรูปตุ๊กตา", 400);
    const id = uid();
    const has_shield = get("has_shield") === "true";
    const imageUrl = URL.createObjectURL(image as Blob);
    keepLayers(imageUrl, fd);
    state.rows.push({
      id,
      owner_uuid,
      owner_name: get("owner_name"),
      department: get("department"),
      snowman_name: get("snowman_name"),
      wish_message: get("wish_message"),
      pin_code: get("pin_code"),
      image_url: imageUrl,
      ...pickPosition(state.rows, Math.random),
      hp: 100,
      max_hp: 100,
      has_shield,
      shields: has_shield ? 1 : 0,
      status: "ALIVE",
      last_attacker_name: null,
      last_attacker_uuid: null,
      likes_count: 0,
      destroyed_count: 0,
      times_melted: 0,
      created_at: new Date().toISOString(),
    });
    pushTicker(`☃️ ${get("owner_name")} (${get("department")}) ปั้น "${get("snowman_name")}" มายืนหน้าตึกแล้ว!${has_shield ? " 🛡️ พร้อมโล่" : ""}`);
    return { id };
  }

  const edit = url.pathname.match(/^\/api\/snowmen\/([^/]+)$/);
  if (edit && init?.method === "PATCH") {
    const s = find(edit[1]);
    const fd = init.body as FormData;
    const get = (k: string) => String(fd.get(k) ?? "").trim();
    if (s.owner_uuid !== get("player_uuid") && get("pin_code") !== s.pin_code)
      fail("แก้ไขได้เฉพาะเจ้าของ (หรือใส่ PIN ให้ถูกต้อง · โหมดตัวอย่างใช้ 1234)", 403);
    if (!get("snowman_name") || !get("wish_message")) fail("กรอกชื่อตุ๊กตาและคำอธิษฐานให้ครบนะ", 400);
    if (get("new_pin") && !/^\d{4}$/.test(get("new_pin"))) fail("PIN ใหม่ต้องเป็นตัวเลข 4 หลัก", 400);
    if (get("new_pin")) s.pin_code = get("new_pin");
    s.snowman_name = get("snowman_name");
    s.wish_message = get("wish_message");
    const image = fd.get("image");
    if (image instanceof Blob && image.size > 0) {
      s.image_url = URL.createObjectURL(image);
      keepLayers(s.image_url, fd);
    }
    pushTicker(`✏️ ${s.owner_name} ปรับโฉม "${s.snowman_name}" ใหม่ ไปส่องกันเร็ว!`);
    return { ok: true, image_url: s.image_url };
  }

  const m = url.pathname.match(/^\/api\/snowmen\/([^/]+)\/(attack|like|revive|shield|heal|move)$/);
  if (m) {
    const s = find(m[1]);
    const player = body.player_uuid;
    switch (m[2]) {
      case "like": {
        const key = `${player}:${s.id}:${new Date().toDateString()}`;
        if (init?.method === "DELETE") {
          if (!state.likes.delete(key)) fail("วันนี้ยังไม่ได้ส่งหัวใจให้ตัวนี้", 409);
          s.likes_count = Math.max(0, s.likes_count - 1);
          refreshTop3();
          return { likes_count: s.likes_count };
        }
        if (s.owner_uuid === player) fail("กดไลก์ตัวเองไม่ได้นะ 😆", 400);
        if (state.likes.has(key)) fail("วันนี้กดไลก์ตัวนี้ไปแล้ว พรุ่งนี้มาใหม่นะ", 429);
        state.likes.add(key);
        s.likes_count += 1;
        refreshTop3();
        return { likes_count: s.likes_count };
      }
      case "attack": {
        const weapon = body.weapon_type as WeaponType;
        const name = body.player_name || "นักปาลึกลับ";
        if (s.owner_uuid === player) fail("อย่าปาใส่ตัวเองสิ!", 400);
        if (s.status === "MELTED") fail("ตัวนี้ละลายไปแล้ว ปล่อยเขาไปเถอะ", 400);
        gateAttacker(player);
        if (weapon === "snowball") {
          const left = Math.ceil(((state.cooldown.get(player) ?? 0) - Date.now()) / 1000);
          if (left > 0) fail("กำลังปั้นลูกบอลหิมะลูกใหม่...", 429, { cooldown: left });
          state.cooldown.set(player, Date.now() + ATTACK_COOLDOWN_SEC * 1000);
        } else {
          const bag = inv(player);
          if (!bag[weapon]) fail("คุณไม่มีอาวุธชิ้นนี้ ไปจับซานต้าก่อน!", 400);
          bag[weapon] -= 1;
        }
        const res = applyAttack(s, weapon, player, name);
        const msg = tickerFor(name, weapon, res.result, s, res.hp, "burned" in res ? res.burned : 0);
        if (msg) pushTicker(msg);
        pushFx({ by: name, from: snowmanOf(player), to: s.id, w: weapon, r: res.result, d: WEAPON_DAMAGE[weapon] });
        return {
          ...res,
          max_hp: s.max_hp,
          owner_name: s.owner_name,
          snowman_name: s.snowman_name,
          damage: WEAPON_DAMAGE[weapon],
          cooldown: weapon === "snowball" ? ATTACK_COOLDOWN_SEC : 0,
        };
      }
      case "revive": {
        let viaPin = false;
        if (s.owner_uuid !== player) {
          if (body.pin_code !== s.pin_code) fail("PIN ไม่ถูกต้อง (โหมดตัวอย่างใช้ 1234)", 403);
          viaPin = true;
        }
        const wasMelted = s.status === "MELTED";
        const b = body as unknown as { start?: boolean; game?: boolean };
        if (b.start === true) {
          if (!wasMelted) fail("ตุ๊กตายังไม่ละลาย ไม่ต้องปั้นคืนชีพ", 400);
          const prev = demoReviveStart.get(s.id);
          if (!prev || Date.now() - prev > 300_000) demoReviveStart.set(s.id, Date.now());
          return { ok: true, started: true };
        }
        let revived = false;
        if (wasMelted && b.game === true) {
          const t = demoReviveStart.get(s.id);
          if (!t || Date.now() - t < REVIVE_MIN_MS) fail("ซ้อนก้อนหิมะให้ครบก่อนนะ ⛄", 400);
          demoReviveStart.delete(s.id);
          s.status = "ALIVE";
          s.hp = s.max_hp;
          revived = true;
          pushTicker(`✨ ${s.owner_name} ซ้อนก้อนหิมะปั้น "${s.snowman_name}" คืนชีพแล้ว! ระวังโดนเอาคืนนะ!`);
        }
        return {
          ok: true,
          revived,
          identity: viaPin ? { uuid: s.owner_uuid, name: s.owner_name, dept: s.department } : undefined,
        };
      }
      case "move": {
        if (s.owner_uuid !== player) fail("ย้ายได้เฉพาะตุ๊กตาของตัวเอง", 403);
        const b = body as unknown as { pos_x: number; pos_y: number };
        const problem = placeProblem(Number(b.pos_x), Number(b.pos_y), state.rows.filter((r) => r.id !== s.id));
        if (problem) fail(problem, 400);
        const left = Math.ceil(((demoMoveCooldown.get(s.id) ?? 0) - Date.now()) / 1000);
        if (left > 0) fail(`เพิ่งย้ายไป อีก ${Math.ceil(left / 60)} นาทีค่อยย้ายใหม่นะ`, 429, { cooldown: left });
        demoMoveCooldown.set(s.id, Date.now() + MOVE_COOLDOWN_SEC * 1000);
        s.pos_x = +Number(b.pos_x).toFixed(2);
        s.pos_y = +Number(b.pos_y).toFixed(2);
        return { ok: true, pos_x: s.pos_x, pos_y: s.pos_y, cooldown: MOVE_COOLDOWN_SEC };
      }
      case "heal": {
        if (s.status === "MELTED") fail("ละลายไปแล้ว ต้องกู้ชีพก่อนนะ", 400);
        if (s.hp >= s.max_hp) fail("ตุ๊กตาเลือดเต็มอยู่แล้ว เก็บถุงมือไว้ก่อน", 400);
        const bag = inv(player);
        if (!bag.mitten) fail("คุณไม่มีถุงมือปั้นหิมะ", 400);
        bag.mitten -= 1;
        const before = s.hp;
        s.hp = Math.min(s.max_hp, s.hp + MITTEN_HEAL);
        pushTicker(
          s.owner_uuid !== player
            ? `🤝 ${body.player_name || "ใครบางคน"} ปั้นหิมะช่วยตุ๊กตาของ ${s.owner_name} +${s.hp - before} HP กลับมา ${s.hp} HP!`
            : `🧤 ${s.owner_name} ปั้นหิมะเติมตุ๊กตาจนแข็งแรง กลับมา ${s.hp} HP!`,
        );
        return { hp: s.hp };
      }
      case "shield": {
        if (s.owner_uuid !== player) fail("ใส่โล่ได้เฉพาะตุ๊กตาตัวเอง", 403);
        if (s.status === "MELTED") fail("กู้ชีพตุ๊กตาก่อนแล้วค่อยใส่โล่", 400);
        if (s.shields >= MAX_SHIELDS) fail(`โล่เต็ม ${MAX_SHIELDS} ชั้นแล้ว`, 400);
        const bag = inv(player);
        if (!bag.extra_shield) fail("คุณไม่มีโล่สำรอง", 400);
        bag.extra_shield -= 1;
        s.shields += 1;
        s.has_shield = true;
        pushTicker(
          s.shields >= MAX_SHIELDS
            ? `🛡️🛡️🛡️ ${s.owner_name} ติดโล่น้ำแข็งเต็ม ${MAX_SHIELDS} ชั้น! ต้องใช้คบเพลิงแล้วมั้ง`
            : `🛡️ ${s.owner_name} ติดโล่น้ำแข็งให้ตุ๊กตา (${s.shields} ชั้น) ใครจะกล้าปา?`,
        );
        return { ok: true, shields: s.shields };
      }
    }
  }

  if (url.pathname === "/api/rocket") {
    const player = body.player_uuid;
    const name = body.player_name || "นักปาลึกลับ";
    const b = body as unknown as { x: number; y: number };
    const mine = gateAttacker(player);
    const bag = inv(player);
    if (!bag.rocket) fail("คุณไม่มีจรวด ไปจับซานต้าก่อน!", 400);
    bag.rocket -= 1;
    const hits = rocketTargets(state.rows, { x: Number(b.x), y: Number(b.y) }, mine.id).map((t) => {
      const row = find(t.id);
      // applyAttack ใช้ดาเมจตามอาวุธ: จำลองดาเมจจรวดด้วยการลด HP ตรงๆ แบบเดียวกับ attack_snowman
      if (row.shields > 0) {
        row.shields -= 1;
        row.has_shield = row.shields > 0;
        return { id: t.id, damage: t.damage, result: "SHIELD_BROKEN" as const, hp: row.hp, owner_name: row.owner_name, shields: row.shields };
      }
      row.hp = Math.max(0, row.hp - t.damage);
      row.last_attacker_name = name;
      row.last_attacker_uuid = player;
      if (row.hp === 0) {
        row.status = "MELTED";
        row.times_melted += 1;
        mine.destroyed_count += 1;
      }
      return { id: t.id, damage: t.damage, result: row.hp === 0 ? ("MELTED" as const) : ("HIT" as const), hp: row.hp, owner_name: row.owner_name, shields: row.shields };
    });
    const melted = hits.filter((h) => h.result === "MELTED").length;
    pushFx({ by: name, from: mine.id, to: "", w: "rocket", x: Number(b.x), y: Number(b.y), hits: hits.map((h) => ({ id: h.id, r: h.result, d: h.damage })) });
    pushTicker(
      hits.length === 0
        ? `🚀 ${name} ยิงจรวดหิมะลงลาน… แต่ไม่โดนใครเลย 😅`
        : `🚀💥 ${name} ยิงจรวดถล่มลาน! โดน ${hits.length} ตัว${melted ? ` ละลายคาที่ ${melted} ตัว!` : ""}`,
    );
    return { hits };
  }

  if (url.pathname === "/api/santa") {
    const player = body.player_uuid;
    if ((state.santaClaim.get(player) ?? 0) > Date.now()) fail("ซานต้าเพิ่งให้ของคุณไป รอรอบหน้านะ 🎅", 429);
    state.santaClaim.set(player, Date.now() + 10_000);
    const items: SantaItem[] = rollSantaBag();
    if (demoBoss?.phase === "active" && Math.random() < BOSS.chicken.santaChance) items.push("chicken");
    for (const item of items) inv(player)[item] += 1;
    pushTicker(santaTicker(body.player_name || "ใครบางคน", items));
    return { item: items[0], items, inventory: { ...inv(player) } };
  }

  if (url.pathname === "/api/boss/attack") {
    const player = body.player_uuid;
    const name = body.player_name || "นักปาลึกลับ";
    const weapon = body.weapon as BossWeapon;
    if (!BOSS_WEAPONS.includes(weapon)) fail("ข้อมูลไม่ถูกต้อง", 400);
    const now = Date.now();
    if (!demoBoss || demoBoss.phase !== "active" || now >= demoBoss.ends_at) fail("ตอนนี้ไม่มีบอสให้ตีแล้ว", 409);
    const mine = gateAttacker(player);
    const bag = inv(player);
    if (weapon === "chicken") {
      if (demoChicken && demoChicken.until > now) fail("ไอเนสยังกินไก่ชิ้นเดิมไม่หมดเลย เก็บไว้ใช้รอบหน้านะ", 409);
      if (!bag.chicken) fail("คุณไม่มีไก่ทอด ไปจับซานต้าตอนบอสโผล่ก่อน!", 400);
      bag.chicken -= 1;
      demoChicken = { by: name, until: now + BOSS.chicken.durMs };
      pushFx({ by: name, from: mine.id, to: "boss", w: "chicken" });
      pushTicker(bossTicker("chicken", name));
      return { chicken: demoChicken };
    }
    if (weapon === "snowball") {
      const left = Math.ceil(((demoBossCd.get(player) ?? 0) - now) / 1000);
      if (left > 0) fail("กำลังปั้นลูกใหม่...", 429, { cooldown: left });
      demoBossCd.set(player, now + BOSS.snowballCooldownSec * 1000);
    } else {
      if (!bag[weapon]) fail("คุณไม่มีอาวุธชิ้นนี้ ไปจับซานต้าก่อน!", 400);
      bag[weapon] -= 1;
    }
    return { ...demoBossHit(player, name, weapon), cooldown: weapon === "snowball" ? BOSS.snowballCooldownSec : 0 };
  }

  if (url.pathname === "/api/boss/reward") {
    return { reward: demoBossRewards.get(`${url.searchParams.get("id")}:${url.searchParams.get("player")}`) ?? null };
  }

  return fail(`โหมดตัวอย่างไม่รองรับ ${path}`, 404);
}

/** เรียก API จำลอง โยน error รูปแบบเดียวกับ api() จริง */
export async function demoApi<T>(
  path: string,
  init: (RequestInit & { json?: unknown }) | undefined,
  makeError: (msg: string, status: number, data: Record<string, unknown>) => Error,
): Promise<T> {
  await new Promise((r) => setTimeout(r, 120)); // หน่วงนิดหน่อยให้เหมือนเรียกเน็ต
  try {
    return (await route(path, init)) as T;
  } catch (e) {
    if (e instanceof DemoError) throw makeError(e.message, e.status, e.data);
    throw e;
  }
}
