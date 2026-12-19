/**
 * 🐕‍🦺 บอสไอเนสร่างยักษ์ — กติกาที่ใช้ร่วมกันทั้ง API จริง โหมดตัวอย่าง และหน้าเว็บ
 *
 *  - โผล่ทุก 2 ชม. (เวลาไทย) 09:00, 11:00, 13:00, 15:00, 17:00 (รอบสุดท้ายอยู่ถึง 18:00) อยู่จนโดนปราบหรือหมดเวลา (หมดเวลา = หนี + ฉี่ใส่ 5 ตัว)
 *  - เลือด = 600 × ตุ๊กตาที่ยังยืน (ขั้นต่ำ 6,000) ทุกคนตีก้อนเดียวกัน
 *  - 🍑 ก้นโผล่: ทุก 90 วิ หันก้น 6 วิ ตีตอนนั้น ×3 (ตารางเวลาคำนวณจากเวลาเริ่ม ทุกเครื่องเห็นตรงกัน โกงไม่ได้)
 *  - 🍗 ล่อไก่: ใช้ไก่ทอด บอสมัวกิน 30 วิ ทุกคนตี ×2
 *  - 👊 รุมยำ: ใน 15 วิมีคนตี 3 คนขึ้นไป ×1.5
 *  - 😡 คลั่ง: เลือดลงถึงครึ่ง ฉี่ใส่ตุ๊กตาสุ่ม 3 ตัวทันที
 *  - 🎁 กองรางวัลรวม 1.5 ชิ้นต่อตุ๊กตา แบ่งตามสัดส่วนดาเมจ (ต้องตี ≥2% ของเลือด) + ผู้ปราบ +2 + ตีตัวสุดท้าย +1
 */
import { ROCKET, rollSantaItem, WEAPON_DAMAGE } from "./constants";
import type { SantaItem, WeaponType } from "./types";

export const BOSS = {
  name: "ไอเนสร่างยักษ์ 🐕‍🦺",
  hpPerSnowman: 600,
  minHp: 6000,
  /** ชั่วโมงเวลาไทย [เริ่ม, จบ) */
  slots: [
    [9, 11],
    [11, 13],
    [13, 15],
    [15, 17],
    [17, 18],
  ] as [number, number][],
  /** ปาหิมะใส่บอสได้ถี่กว่าปกติ (ปกติ 30 วิ) */
  snowballCooldownSec: 5,
  butt: { firstMs: 60_000, everyMs: 90_000, durMs: 6_000, mult: 3 },
  chicken: { durMs: 30_000, mult: 2, santaChance: 0.3 },
  combo: { windowMs: 15_000, people: 3, mult: 1.5 },
  rage: { victims: 3 },
  flee: { victims: 5 },
  peeDamage: 100,
  /** ต้องตีอย่างน้อยกี่ส่วนของเลือดบอสถึงจะได้ส่วนแบ่งจากกองรางวัล */
  rewardMinShare: 0.02,
  championBonus: 2,
  lastHitBonus: 1,
};

export type BossWeapon = WeaponType | "rocket" | "chicken";
export const BOSS_WEAPONS: BossWeapon[] = ["snowball", "hairdryer", "hot_water", "fire", "rocket", "chicken"];

export function bossBaseDamage(w: Exclude<BossWeapon, "chicken">) {
  return w === "rocket" ? ROCKET.center : WEAPON_DAMAGE[w];
}

export function bossMaxHp(alive: number) {
  return Math.max(BOSS.minHp, BOSS.hpPerSnowman * alive);
}

/** สถานะบอสที่เก็บไว้ (Redis / โหมดตัวอย่าง) — เลือด ดาเมจรายคน ไก่ คอมโบ เก็บแยก key เพื่อให้อัปเดตแบบ atomic */
export interface BossState {
  id: string;
  phase: "active" | "won" | "fled";
  max_hp: number;
  started_at: number;
  ends_at: number;
  ended_at?: number;
  raged?: boolean;
  /** กองรางวัลรวม (ชิ้น) */
  pool?: number;
  champion?: { name: string; snowman_id: string | null; dmg: number } | null;
  last_hit?: string | null;
}

const TH = 7 * 3600_000;

/** รอบบอสที่ตรงกับเวลานี้ (เวลาไทย) · null = นอกเวลาบอส */
export function bossSlotAt(now: number): { id: string; start: number; end: number } | null {
  const th = new Date(now + TH);
  const day = th.toISOString().slice(0, 10);
  const h = th.getUTCHours();
  const midnight = Date.UTC(th.getUTCFullYear(), th.getUTCMonth(), th.getUTCDate()) - TH;
  for (const [a, b] of BOSS.slots) if (h >= a && h < b) return { id: `${day}@${a}`, start: midnight + a * 3600_000, end: midnight + b * 3600_000 };
  return null;
}

/** ช่วงก้นโผล่ (ตารางเวลาคงที่นับจากเวลาเริ่ม) */
export function buttWindow(startedAt: number, now: number) {
  const { firstMs, everyMs, durMs } = BOSS.butt;
  const t = now - startedAt - firstMs;
  if (t < 0) return { active: false, endsAt: 0, nextAt: startedAt + firstMs };
  const k = Math.floor(t / everyMs);
  const start = startedAt + firstMs + k * everyMs;
  if (now < start + durMs) return { active: true, endsAt: start + durMs, nextAt: start + everyMs };
  return { active: false, endsAt: 0, nextAt: start + everyMs };
}

/** ตัวคูณรวม + ป้ายบอกที่มา */
export function bossMultiplier(opts: { butt: boolean; chicken: boolean; combo: number }) {
  let m = 1;
  const tags: string[] = [];
  if (opts.butt) {
    m *= BOSS.butt.mult;
    tags.push("🍑×3");
  }
  if (opts.chicken) {
    m *= BOSS.chicken.mult;
    tags.push("🍗×2");
  }
  if (opts.combo >= BOSS.combo.people) {
    m *= BOSS.combo.mult;
    tags.push("👊×1.5");
  }
  return { mult: m, tags };
}

/**
 * 🎁 กองรางวัลรวม: ของทั้งรอบ = pool ชิ้น (1.5 ชิ้นต่อตุ๊กตาที่ยืนตอนบอสเกิด) แบ่งตามสัดส่วนดาเมจ
 *  - ต้องตีอย่างน้อย 2% ของเลือดบอสถึงจะได้ส่วนแบ่ง (ได้อย่างน้อย 1 ชิ้น) · ปัดเศษแบบ largest remainder
 *  - ผู้ปราบ (แรงสุด) +2 ชิ้น · ตีตัวสุดท้าย +1 ชิ้น
 * ของทั้งเซิร์ฟเวอร์จึงมีเพดาน คนมาตีเยอะแค่ไหนก็ไม่เฟ้อ · players: key = ตัวระบุผู้เล่น (uuid)
 */
export function bossRewards(
  players: { key: string; name: string; dmg: number }[],
  lastHitKey: string | null,
  pool: number,
  maxHp: number,
  rand: () => number = Math.random,
) {
  const sorted = [...players].sort((a, b) => b.dmg - a.dmg);
  const minDmg = maxHp * BOSS.rewardMinShare;
  const eligible = sorted.filter((p) => p.dmg >= minDmg);
  const sum = eligible.reduce((a, p) => a + p.dmg, 0);
  const share = new Map<string, number>();
  if (sum > 0) {
    const raw = eligible.map((p) => ({ key: p.key, x: (pool * p.dmg) / sum }));
    raw.forEach((q) => share.set(q.key, Math.max(1, Math.floor(q.x))));
    let left = pool - [...share.values()].reduce((a, b) => a + b, 0);
    // คนที่ได้ขั้นต่ำ 1 ชิ้นไปแล้ว (ส่วนแบ่งจริงไม่ถึง 1) ไม่ต้องได้เศษซ้ำ
    for (const q of raw.filter((q) => q.x >= 1).sort((a, b) => (b.x % 1) - (a.x % 1))) {
      if (left <= 0) break;
      share.set(q.key, share.get(q.key)! + 1);
      left--;
    }
  }
  const top = eligible[0] ?? null;
  const out = new Map<string, { items: SantaItem[]; dmg: number; rank: number; champion: boolean; lastHit: boolean }>();
  sorted.forEach((p, i) => {
    const champion = top?.key === p.key;
    const lastHit = p.key === lastHitKey;
    const n = (share.get(p.key) ?? 0) + (champion ? BOSS.championBonus : 0) + (lastHit ? BOSS.lastHitBonus : 0);
    out.set(p.key, { items: Array.from({ length: n }, () => rollSantaItem(rand)), dmg: p.dmg, rank: i + 1, champion, lastHit });
  });
  return { rewards: out, champion: top };
}

/** ขนาดกองรางวัล: 1.5 ชิ้นต่อตุ๊กตาที่ยืนตอนบอสเกิด (ขั้นต่ำ 8) */
export const bossPool = (alive: number) => Math.max(8, Math.round(alive * 1.5));

export function bossTicker(kind: "spawn" | "rage" | "won" | "fled" | "chicken", a?: string, b?: string) {
  switch (kind) {
    case "spawn":
      return `🐕‍🦺 ไอเนสร่างยักษ์บุกลาน! ช่วยกันปาจนกว่าจะหนีไป ใครตีแรงได้ของเยอะ (เลือด ${a})`;
    case "rage":
      return `😡 ไอเนสร่างยักษ์คลั่ง! ยกขาฉี่ใส่ตุ๊กตาของ ${a}`;
    case "won":
      return `🏆 ปราบไอเนสร่างยักษ์สำเร็จ! ตีตัวสุดท้ายโดย ${a} · ผู้ปราบไอเนส 🏅 ${b}`;
    case "fled":
      return `🐕‍🦺💨 ไอเนสร่างยักษ์ฉี่ใส่ตุ๊กตาของ ${a} แล้ววิ่งหนีไป! รอบหน้าช่วยกันใหม่นะ`;
    case "chicken":
      return `🍗 ${a} โยนไก่ทอดล่อไอเนส! บอสมัวกิน 30 วิ ทุกคนตีแรง ×2 รีบเลย!`;
  }
}
