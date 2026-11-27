import type { SantaItem, WeaponType } from "./types";

export const WEAPON_DAMAGE: Record<WeaponType, number> = {
  snowball: 20,
  hairdryer: 60,
  hot_water: 100,
};

export const ATTACK_COOLDOWN_SEC = 30;
export const POLL_INTERVAL_MS = 8000;
export const SANTA_INTERVAL_MS = 90_000;
export const SANTA_CLAIM_COOLDOWN_SEC = 60;

export const TREE_LEVELS = { lights: 10, star: 25, gifts: 50 } as const;

export const ITEM_INFO: Record<SantaItem, { label: string; emoji: string; desc: string }> = {
  hairdryer: { label: "ไดร์เป่าผม", emoji: "💨", desc: "เป่าลด 60 HP" },
  hot_water: { label: "ถังน้ำร้อน", emoji: "♨️", desc: "สาดลด 100 HP ทีเดียวจอด" },
  extra_shield: { label: "โล่น้ำแข็งสำรอง", emoji: "🛡️", desc: "เติมเกราะให้ตุ๊กตาตัวเอง" },
};

export const EMPTY_INVENTORY = { hairdryer: 0, hot_water: 0, extra_shield: 0 };

/** พื้นที่ห้ามวางตุ๊กตา (ต้นคริสต์มาส + โพเดียม) เป็นเปอร์เซ็นต์ของลาน */
export const TREE_ZONE = { x1: 36, x2: 64, y1: 0, y2: 78 };
