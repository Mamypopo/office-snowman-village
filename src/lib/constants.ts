import type { SantaItem, WeaponType } from "./types";

export const WEAPON_DAMAGE: Record<WeaponType, number> = {
  snowball: 20,
  hairdryer: 60,
  hot_water: 100,
  fire: 40,
};

/** อาวุธที่เผาโล่ทิ้งทุกชั้น แล้วโดนเนื้อเต็มๆ (คบเพลิง) */
export const PIERCE_WEAPONS: WeaponType[] = ["fire"];
/** โล่ซ้อนได้สูงสุดกี่ชั้น */
export const MAX_SHIELDS = 3;

export const ATTACK_COOLDOWN_SEC = 30;
export const POLL_INTERVAL_MS = 5000;
export const SANTA_INTERVAL_MS = 90_000;
export const SANTA_CLAIM_COOLDOWN_SEC = 60;
/** ถุงมือปั้นหิมะ เติม HP เท่านี้ */
export const MITTEN_HEAL = 40;
/** น้ำหนักการสุ่มของจากซานต้า (รับได้ไม่จำกัด สุ่มล้วนๆ) */
export const SANTA_DROPS: [SantaItem, number][] = [
  ["hairdryer", 35],
  ["mitten", 25],
  ["extra_shield", 25],
  ["hot_water", 15],
  ["rocket", 8],
  ["fire", 12],
];

export const TREE_LEVELS = { lights: 5, star: 15, gifts: 25 } as const;

export const ITEM_INFO: Record<SantaItem, { label: string; emoji: string; desc: string }> = {
  hairdryer: { label: "ไดร์เป่าผม", emoji: "💨", desc: "เป่าลด 60 HP" },
  hot_water: { label: "ถังน้ำร้อน", emoji: "♨️", desc: "สาดลด 100 HP ทีเดียวจอด" },
  extra_shield: { label: "โล่น้ำแข็งสำรอง", emoji: "🛡️", desc: "เติมโล่ให้ตุ๊กตาตัวเอง ซ้อนได้ 3 ชั้น" },
  mitten: { label: "ถุงมือปั้นหิมะ", emoji: "🧤", desc: "เติม +40 HP ให้ตุ๊กตาตัวเอง หรือช่วยเพื่อนก็ได้" },
  fire: { label: "คบเพลิง", emoji: "🔥", desc: "เผาโล่ทิ้งทุกชั้น แล้วลด 40 HP" },
  rocket: { label: "จรวดหิมะถล่มลาน", emoji: "🚀", desc: "ยิงใส่จุดไหนก็ได้บนลาน โดนทุกตัวในวง -35 ถึง -70 HP" },
  chicken: { label: "ไก่ทอด", emoji: "🍗", desc: "ล่อไอเนสร่างยักษ์ให้มัวกิน 30 วิ ทุกคนตีแรง ×2 (ใช้ได้ตอนบอสโผล่)" },
};

export const EMPTY_INVENTORY = { hairdryer: 0, hot_water: 0, extra_shield: 0, mitten: 0, rocket: 0, fire: 0, chicken: 0 };

/** สุ่มของจากซานต้าตามน้ำหนักใน SANTA_DROPS */
export function rollSantaItem(rand: () => number = Math.random): SantaItem {
  let n = rand() * SANTA_DROPS.reduce((a, [, w]) => a + w, 0);
  for (const [item, w] of SANTA_DROPS) {
    n -= w;
    if (n < 0) return item;
  }
  return "hairdryer";
}

/** โชคจากซานต้า: ถุงยักษ์ 1 ใน 50 ได้ 3 ชิ้น · ถุงใหญ่ 1 ใน 10 ได้ 2 ชิ้น · ปกติ 1 ชิ้น */
export const SANTA_BAGS = { giant: { chance: 0.02, count: 3 }, big: { chance: 0.1, count: 2 } };

/** สุ่มของทั้งถุง (แต่ละชิ้นสุ่มแยกกัน) */
export function rollSantaBag(rand: () => number = Math.random): SantaItem[] {
  const r = rand();
  const count =
    r < SANTA_BAGS.giant.chance ? SANTA_BAGS.giant.count
    : r < SANTA_BAGS.giant.chance + SANTA_BAGS.big.chance ? SANTA_BAGS.big.count
    : 1;
  return Array.from({ length: count }, () => rollSantaItem(rand));
}

/** ชื่อถุงตามจำนวนชิ้น (null = ถุงปกติ) */
export function santaBagName(count: number) {
  return count >= SANTA_BAGS.giant.count ? "🎁🎁 ถุงยักษ์" : count >= SANTA_BAGS.big.count ? "🎁 ถุงใหญ่" : null;
}

/** ข้อความแถบข่าวตอนจับซานต้าได้ */
export function santaTicker(name: string, items: SantaItem[]) {
  const list = items.map((i) => `${ITEM_INFO[i].emoji} ${ITEM_INFO[i].label}`).join(" + ");
  const bag = santaBagName(items.length);
  return bag ? `${bag}! ${name} คว้าซานต้าได้ ${items.length} ชิ้น: ${list}!` : `🎅 ${name} คว้าซานต้าทัน ได้ ${list}!`;
}

/** พื้นที่ห้ามวางตุ๊กตา: แถบกลางลานทั้งแนว (ต้นคริสต์มาส + โพเดียม Top 3 + ทางเดินเข้าตึก) เป็นเปอร์เซ็นต์ของลาน */
export const TREE_ZONE = { x1: 34, x2: 66, y1: 0, y2: 100 };

/** สเกลตามความลึก: ตัวไกล (บน) 0.75x → ตัวใกล้จอ (ล่าง) 1.1x */
export function depthScale(y: number) {
  return 0.75 + 0.35 * Math.min(1, Math.max(0, (y - 8) / 84));
}

/**
 * ระยะห่างขั้นต่ำของตุ๊กตาสองตัว (เปอร์เซ็นต์ของลาน) ตามขนาดจริงที่ความลึกนั้น
 * ซากน้ำแข็งที่ละลายแล้วกว้างกว่าตัวปกติ จึงเผื่อที่ให้มากขึ้น
 */
function gap(a: { pos_y: number; melted?: boolean }, b: { pos_y: number; melted?: boolean }) {
  const w = (s: { pos_y: number; melted?: boolean }) => 10 * depthScale(s.pos_y) * (s.melted ? 1.35 : 1);
  return { x: (w(a) + w(b)) / 2, y: 24 * (depthScale(a.pos_y) + depthScale(b.pos_y)) / 2 };
}

/** ระยะแบบวงรีที่ปรับตามขนาดแล้ว: < 1 แปลว่าทับกัน */
function normDist(a: { pos_x: number; pos_y: number; melted?: boolean }, b: { pos_x: number; pos_y: number; melted?: boolean }) {
  const g = gap(a, b);
  return Math.hypot((a.pos_x - b.pos_x) / g.x, (a.pos_y - b.pos_y) / g.y);
}

const inZone = (x: number, y: number) => x > TREE_ZONE.x1 && x < TREE_ZONE.x2 && y > TREE_ZONE.y1 && y < TREE_ZONE.y2;

/**
 * สุ่มพิกัดตุ๊กตาตัวใหม่ (ใช้ทั้ง API จริงและโหมดตัวอย่าง)
 * best-candidate: สุ่มจุดที่เป็นไปได้ 600 จุดนอกโซนกลาง แล้วเลือกจุดที่ห่างจากตัวอื่นมากที่สุด
 * (ลานโล่งจะไม่ทับกันเลย ลานแน่นก็ยังได้ตำแหน่งที่ทับน้อยที่สุด ไม่มีวันหาไม่เจอ)
 */
export function pickPosition(taken: { pos_x: number; pos_y: number; status?: string }[], rand: () => number = Math.random) {
  const others = taken.map((t) => ({ pos_x: t.pos_x, pos_y: t.pos_y, melted: t.status === "MELTED" }));
  let best = { pos_x: 20, pos_y: 50 };
  let bestScore = -1;
  for (let i = 0; i < 600; i++) {
    const x = 8 + rand() * 84;
    const y = 10 + rand() * 82;
    if (inZone(x, y)) continue;
    const c = { pos_x: x, pos_y: y, melted: true }; // เผื่อที่ไว้เผื่อวันหนึ่งละลาย
    let score = Infinity;
    for (const o of others) score = Math.min(score, normDist(c, o));
    if (score > bestScore) {
      bestScore = score;
      best = { pos_x: +x.toFixed(2), pos_y: +y.toFixed(2) };
      if (score > 2.5) break; // ลานยังโล่งมาก ไม่ต้องหาต่อ
    }
  }
  return best;
}

/**
 * จัดตำแหน่งที่ใช้แสดงผล: ดันตัวที่ยังทับกัน (ข้อมูลเก่า / ลานแน่น) ให้แยกออก และไม่ให้เข้าโซนกลาง
 * ไม่แก้ข้อมูลในฐาน คำนวณแบบ deterministic ทุกเครื่องเห็นเหมือนกัน
 */
export function resolveLayout(items: { id: string; pos_x: number; pos_y: number; status: string }[]) {
  const pts = items.map((s) => ({ id: s.id, pos_x: displayX(s.pos_x), pos_y: s.pos_y, melted: s.status === "MELTED" }));
  for (let iter = 0; iter < 40; iter++) {
    let moved = false;
    for (let i = 0; i < pts.length; i++) {
      for (let j = i + 1; j < pts.length; j++) {
        const a = pts[i];
        const b = pts[j];
        const g = gap(a, b);
        let nx = (b.pos_x - a.pos_x) / g.x;
        let ny = (b.pos_y - a.pos_y) / g.y;
        const d = Math.hypot(nx, ny);
        if (d >= 1) continue;
        if (d < 1e-6) {
          nx = i % 2 ? 1 : -1;
          ny = 0;
        } else {
          nx /= d;
          ny /= d;
        }
        const push = (1 - d) * 0.5 * 0.6;
        a.pos_x -= nx * g.x * push;
        a.pos_y -= ny * g.y * push;
        b.pos_x += nx * g.x * push;
        b.pos_y += ny * g.y * push;
        moved = true;
      }
    }
    for (const p of pts) {
      p.pos_x = Math.min(95, Math.max(5, p.pos_x));
      p.pos_y = Math.min(95, Math.max(8, p.pos_y));
      p.pos_x = displayX(p.pos_x);
    }
    if (!moved) break;
  }
  return new Map(pts.map((p) => [p.id, { x: p.pos_x, y: p.pos_y }]));
}

/** ตุ๊กตาเก่าที่บันทึกไว้ก่อนขยายโซนกลาง: ดันออกไปขอบโซนตอนแสดงผล (ไม่แก้ข้อมูลในฐาน) */
export function displayX(pos_x: number) {
  if (pos_x <= TREE_ZONE.x1 || pos_x >= TREE_ZONE.x2) return pos_x;
  return pos_x < 50 ? TREE_ZONE.x1 - 1.5 : TREE_ZONE.x2 + 1.5;
}

/** มินิเกมซ้อนก้อนหิมะ: ต้องเริ่มเกมก่อนอย่างน้อยกี่มิลลิวินาทีถึงจะคืนชีพได้ (กันยิง API ข้ามเกม) */
export const REVIVE_MIN_MS = 8000;

/* ------------------------------------------------------------------ */
/* ย้ายที่ยืน + จรวดถล่มลาน (ใช้ร่วมกันทั้ง API จริง โหมดตัวอย่าง และหน้าเว็บ) */
/* ------------------------------------------------------------------ */

/** ย้ายที่ยืนได้ทุกๆ กี่วินาที (กันย้ายหนีจรวดทุกครั้ง) */
export const MOVE_COOLDOWN_SEC = 600;

/** ขอบเขตลานที่วางตุ๊กตาได้ (เปอร์เซ็นต์) */
export const YARD_BOUNDS = { x1: 6, x2: 94, y1: 12, y2: 92 };

/**
 * จรวดหิมะถล่มลาน: วงระเบิดเป็นวงรีบนพื้น (ลานกว้างกว่าสูงมาก หน่วยเป็นเปอร์เซ็นต์ของลาน)
 * กลางวงแรงสุด ขอบวงเบาสุด · โดนได้สูงสุด maxTargets ตัว (ใกล้จุดระเบิดก่อน)
 */
export const ROCKET = { center: 70, edge: 35, rx: 9, ry: 30, maxTargets: 6 };

export interface LayoutItem {
  id: string;
  pos_x: number;
  pos_y: number;
  status: string;
  likes_count: number;
  created_at: string;
}

/** Top 3 ตามหัวใจ (ยืนบนแท่น ไม่ได้ยืนบนลาน) */
export function top3Of<T extends { id: string; likes_count: number; created_at: string }>(items: T[]): T[] {
  return [...items]
    .filter((s) => s.likes_count > 0)
    .sort((a, b) => b.likes_count - a.likes_count || a.created_at.localeCompare(b.created_at))
    .slice(0, 3);
}

/** ตำแหน่งที่แสดงบนลานจริงของทุกตัวที่ยืนบนลาน (ตัดตัวบนแท่น Top 3 ออก) เรียงตาม created_at เหมือนหน้าเว็บ */
export function yardLayout(items: LayoutItem[]) {
  const top = top3Of(items);
  const ids = new Set(top.map((s) => s.id));
  const layout = resolveLayout(items.filter((s) => !ids.has(s.id)));
  top.forEach((s, i) => layout.set(s.id, PODIUM_SPOTS[i]));
  return layout;
}

/**
 * จุดยืนของตุ๊กตาบนแท่น Top 3 (เปอร์เซ็นต์ของลาน ใช้คำนวณวงระเบิดจรวด)
 * แท่นอยู่กลางล่างของลาน: อันดับ 1 ตรงกลางสูงสุด · อันดับ 2 ซ้าย · อันดับ 3 ขวา
 * ความสูง (y) คงที่ทุกขนาดจอเพราะแท่นย่อขยายตามความสูงลาน · ระยะซ้าย-ขวาเฉลี่ยจากจอ 1366×768 (±5.8) กับ 1920×1080 (±8.1)
 */
export const PODIUM_SPOTS = [
  { x: 50, y: 69 },
  { x: 43, y: 78 },
  { x: 57, y: 83.5 },
];

/** วางตุ๊กตาที่จุดนี้ได้ไหม: ในลาน · นอกแถบกลาง · ไม่ทับตัวอื่น (คืนข้อความเหตุผลถ้าไม่ได้) */
export function placeProblem(
  x: number,
  y: number,
  others: { pos_x: number; pos_y: number; status?: string }[],
): string | null {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return "ตำแหน่งไม่ถูกต้อง";
  if (x < YARD_BOUNDS.x1 || x > YARD_BOUNDS.x2 || y < YARD_BOUNDS.y1 || y > YARD_BOUNDS.y2) return "ต้องวางในลานหิมะนะ";
  if (inZone(x, y)) return "ตรงกลางเป็นที่ของต้นคริสต์มาสกับโพเดียม";
  const me = { pos_x: x, pos_y: y };
  for (const o of others) {
    const other = { pos_x: displayX(o.pos_x), pos_y: o.pos_y, melted: o.status === "MELTED" };
    // ยอมให้ชิดกันได้บ้าง (ตอนแสดงผล resolveLayout ดันแยกให้อยู่แล้ว) แค่ห้ามยืนทับจุดเดียวกัน
    if (normDist(me, other) < 0.5) return "ทับตัวอื่นอยู่ ขยับออกมาอีกนิด";
  }
  return null;
}

/** ตุ๊กตาที่โดนจรวด (ตำแหน่งตามที่เห็นบนลาน) เรียงจากใกล้จุดระเบิดไปไกล */
export function rocketTargets(items: LayoutItem[], aim: { x: number; y: number }, excludeId?: string | null) {
  const layout = yardLayout(items);
  const out: { id: string; damage: number; dist: number }[] = [];
  for (const s of items) {
    if (s.id === excludeId || s.status === "MELTED") continue;
    const p = layout.get(s.id);
    if (!p) continue;
    const d = Math.hypot((p.x - aim.x) / ROCKET.rx, (p.y - aim.y) / ROCKET.ry);
    if (d > 1) continue;
    out.push({ id: s.id, dist: d, damage: Math.round(ROCKET.center - (ROCKET.center - ROCKET.edge) * d) });
  }
  return out.sort((a, b) => a.dist - b.dist).slice(0, ROCKET.maxTargets);
}

/* ------------------------------------------------------------------ */
/* 🐕 หมาไอเนส: ทุก 10 นาทีวิ่งไปฉี่ใส่ตุ๊กตาที่ยังยืนอยู่ 1 ตัวแบบสุ่ม       */
/* ------------------------------------------------------------------ */
export const DOG = {
  name: "หมาไอเนส 🐕",
  /** p_attacker_uuid ที่ส่งให้ attack_snowman (ไม่ใช่ผู้เล่น → ไม่มีปุ่มเอาคืน ไม่นับสถิติถล่ม) */
  uuid: "dog",
  damage: 100,
  intervalMs: 10 * 60_000,
  /** เวลาวิ่งจากต้นไม้ไปถึงเป้า ก่อนยกขาฉี่ */
  runMs: 8_000,
};

/** สั่งหมาดำในฉาก 3D วิ่งไปฉี่ (window CustomEvent<DogRunCue>) */
export const DOG_RUN_EVENT = "ines:run";
/** พิกัดเป็นพิกเซลบนจอ (clientX/Y) · ฉาก 3D แปลงเป็นจุดบนพื้นหิมะเอง */
export interface DogRunCue {
  id: string;
  /** จุดที่หมายืนยกขา (ข้างตุ๊กตา) */
  stand: { x: number; y: number };
  /** โคนตุ๊กตาเป้าหมาย (ทิศที่ฉี่พุ่งไป) */
  target: { x: number; y: number };
  /** อีกกี่ ms ถึงเวลาฉี่ */
  strikeInMs: number;
}

/** สั่งฉาก 3D: หมาดำร่างยักษ์ (บอส) / หันก้น / กินไก่ (window CustomEvent<DogBossCue>) */
export const DOG_BOSS_EVENT = "ines:boss";
export interface DogBossCue {
  active: boolean;
  butt: boolean;
  chicken: boolean;
}
/** ตำแหน่งหมาดำบนจอ (clientX/Y กลางลำตัว) ที่ฉาก 3D เขียนไว้ให้หน้าเว็บเล็งของใส่บอส */
export const dogScreen: { x: number; y: number; at: number } = { x: 0, y: 0, at: 0 };

/** สถานะหมาที่เก็บไว้ (Redis / โหมดตัวอย่าง) */
export interface DogState {
  id: string;
  target_id: string;
  target_owner: string;
  phase: "run" | "done";
  strike_at: number;
  /** ออกรอบถัดไปได้เมื่อไหร่ */
  next_at: number;
  result?: "SHIELD_BROKEN" | "HIT" | "MELTED" | "MISSED";
  hp?: number;
  shields?: number;
}

/** สุ่มเป้าหมายรอบใหม่: ตัวที่ยังยืนอยู่ ไม่ใช่เป้ารอบที่แล้ว (ถ้ายังมีตัวอื่นให้เลือก) */
export function pickDogTarget<T extends { id: string; status: string }>(rows: T[], lastTargetId?: string, rand = Math.random) {
  const alive = rows.filter((r) => r.status === "ALIVE");
  const pool = alive.length > 1 ? alive.filter((r) => r.id !== lastTargetId) : alive;
  return pool.length ? pool[Math.floor(rand() * pool.length)] : null;
}

export function dogTicker(phase: "run" | "done", owner: string, result?: DogState["result"]) {
  if (phase === "run") return `🐕 ไอเนสหลุดสายจูง! วิ่งตรงไปหาตุ๊กตาของ ${owner} แล้ว…`;
  if (result === "SHIELD_BROKEN") return `🐕💦 ไอเนสยกขาฉี่ใส่ตุ๊กตาของ ${owner} แต่โล่น้ำแข็งกันไว้ โล่แตก 1 ชั้น!`;
  if (result === "MELTED") return `🐕💦 ไอเนสยกขาฉี่ใส่ตุ๊กตาของ ${owner} ละลายเป็นแอ่งเหลือง!`;
  if (result === "HIT") return `🐕💦 ไอเนสยกขาฉี่ใส่ตุ๊กตาของ ${owner}!`;
  return `🐕 ไอเนสวิ่งไปถึงแต่ตุ๊กตาของ ${owner} ละลายไปก่อนแล้ว เลยเดินกลับ`;
}
