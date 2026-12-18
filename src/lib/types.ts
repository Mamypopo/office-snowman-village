export type SnowmanStatus = "ALIVE" | "MELTED";

/** ข้อมูลตุ๊กตาที่ส่งให้ client (ไม่มี pin_code / owner_uuid / last_attacker_uuid) */
export interface PublicSnowman {
  id: string;
  owner_name: string;
  department: string;
  snowman_name: string;
  wish_message: string;
  image_url: string;
  pos_x: number;
  pos_y: number;
  hp: number;
  max_hp: number;
  has_shield: boolean;
  /** จำนวนชั้นโล่ (0-3) */
  shields: number;
  status: SnowmanStatus;
  last_attacker_name: string | null;
  likes_count: number;
  destroyed_count: number;
  times_melted: number;
  created_at: string;
  /** ตุ๊กตาตัวนี้เป็นของผู้เล่นที่เรียก API หรือไม่ */
  is_mine: boolean;
  /** id ตุ๊กตาของคนที่โจมตีล่าสุด (ใช้กับปุ่ม "เอาคืน!") */
  revenge_target_id: string | null;
}

export interface VillageResponse {
  snowmen: PublicSnowman[];
  ticker: string[];
  inventory: Inventory;
}

export type WeaponType = "snowball" | "hairdryer" | "hot_water" | "fire";
export type SantaItem = "hairdryer" | "hot_water" | "extra_shield" | "mitten" | "rocket" | "fire";
export type Inventory = Record<SantaItem, number>;

export interface Identity {
  uuid: string;
  name: string;
  dept: string;
}
