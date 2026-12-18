import type { SantaItem, WeaponType } from "./types";

export const WEAPON_DAMAGE: Record<WeaponType, number> = {
  snowball: 20,
  hairdryer: 60,
  hot_water: 100,
};

export const ATTACK_COOLDOWN_SEC = 30;
export const POLL_INTERVAL_MS = 5000;
export const SANTA_INTERVAL_MS = 90_000;
export const SANTA_CLAIM_COOLDOWN_SEC = 60;
/**
 * ของจากซานต้ารับได้ไม่จำกัด แต่ของสายป้องกัน (ถุงมือ + โล่) รวมกันได้วันละเท่านี้ต่อคน
 * กันคนเปิดจอค้างสะสมเลือด/เกราะจนตุ๊กตาไม่มีวันละลาย ครบแล้วซานต้าจะสุ่มแต่อาวุธ
 */
export const SANTA_DEFENSE_DAILY = 8;
/** ของสายป้องกัน (นับโควตารายวัน) */
export const DEFENSE_ITEMS: SantaItem[] = ["mitten", "extra_shield"];
/** ถุงมือปั้นหิมะ เติม HP เท่านี้ */
export const MITTEN_HEAL = 40;
/** โอกาสได้ของจากซานต้า (%) */
export const SANTA_DROPS: [SantaItem, number][] = [
  ["hairdryer", 35],
  ["mitten", 25],
  ["extra_shield", 25],
  ["hot_water", 15],
];

export const TREE_LEVELS = { lights: 10, star: 25, gifts: 50 } as const;

export const ITEM_INFO: Record<SantaItem, { label: string; emoji: string; desc: string }> = {
  hairdryer: { label: "ไดร์เป่าผม", emoji: "💨", desc: "เป่าลด 60 HP" },
  hot_water: { label: "ถังน้ำร้อน", emoji: "♨️", desc: "สาดลด 100 HP ทีเดียวจอด" },
  extra_shield: { label: "โล่น้ำแข็งสำรอง", emoji: "🛡️", desc: "เติมเกราะให้ตุ๊กตาตัวเอง" },
  mitten: { label: "ถุงมือปั้นหิมะ", emoji: "🧤", desc: "ปั้นหิมะเติมตุ๊กตาตัวเอง +40 HP" },
};

export const EMPTY_INVENTORY = { hairdryer: 0, hot_water: 0, extra_shield: 0, mitten: 0 };

/** สุ่มของจากซานต้าตามตาราง SANTA_DROPS (attackOnly = ตัดของสายป้องกันออก แล้วสุ่มตามสัดส่วนที่เหลือ) */
export function rollSantaItem(rand: () => number = Math.random, attackOnly = false): SantaItem {
  const table = attackOnly ? SANTA_DROPS.filter(([i]) => !DEFENSE_ITEMS.includes(i)) : SANTA_DROPS;
  let n = rand() * table.reduce((a, [, w]) => a + w, 0);
  for (const [item, w] of table) {
    n -= w;
    if (n < 0) return item;
  }
  return "hairdryer";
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
