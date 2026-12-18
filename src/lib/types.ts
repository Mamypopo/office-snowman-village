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
  /** อีเวนต์หมาไอเนส (ล่าสุด) */
  dog?: DogEvent | null;
  /** เวลาเซิร์ฟเวอร์ (ms) ใช้เทียบนาฬิกาให้แอนิเมชันหมาตรงกันทุกเครื่อง */
  server_now?: number;
}

/** หมาไอเนสวิ่งไปฉี่ใส่ตุ๊กตาแบบสุ่ม */
export interface DogEvent {
  id: string;
  target_id: string;
  target_owner: string;
  /** วิ่ง (run) → ฉี่แล้ว (done) */
  phase: "run" | "done";
  /** เวลาที่ฉี่ (ms) */
  strike_at: number;
  /** ผลหลังฉี่ */
  result?: "SHIELD_BROKEN" | "HIT" | "MELTED" | "MISSED";
  hp?: number;
  shields?: number;
}

export type WeaponType = "snowball" | "hairdryer" | "hot_water" | "fire";
export type SantaItem = "hairdryer" | "hot_water" | "extra_shield" | "mitten" | "rocket" | "fire";
export type Inventory = Record<SantaItem, number>;

export interface Identity {
  uuid: string;
  name: string;
  dept: string;
}
