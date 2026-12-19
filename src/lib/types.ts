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
  /** การโจมตีล่าสุดของทุกคน (ใหม่สุดก่อน) ให้ทุกเครื่องเล่นแอนิเมชันตาม */
  fx?: FxEvent[];
  /** บอสไอเนสร่างยักษ์ (รอบล่าสุดของวัน) */
  boss?: BossEvent | null;
  /** ผู้ปราบไอเนส (แรงสุดของบอสตัวล่าสุดที่โดนปราบวันนี้) */
  champion?: { snowman_id: string | null; name: string } | null;
}

/** การโจมตีหนึ่งครั้ง (เล่นแอนิเมชันให้ทุกเครื่องเห็น) */
export interface FxEvent {
  id: string;
  at: number;
  /** ชื่อคนโจมตี */
  by: string;
  /** id ตุ๊กตาของคนโจมตี (จุดที่ของพุ่งออกมา) · "boss" = บอสฉี่สวน */
  from: string | null;
  /** id ตุ๊กตาเป้าหมาย · "boss" = ตีบอส */
  to: string;
  w: WeaponType | "rocket" | "chicken" | "pee";
  r?: "HIT" | "MELTED" | "SHIELD_BROKEN";
  d?: number;
  /** ตัวคูณดาเมจตอนตีบอส */
  mult?: number;
  /** จรวด: จุดระเบิด (เปอร์เซ็นต์ของลาน) + ตัวที่โดน */
  x?: number;
  y?: number;
  hits?: { id: string; r: "HIT" | "MELTED" | "SHIELD_BROKEN"; d: number }[];
}

export interface BossEvent {
  id: string;
  phase: "active" | "won" | "fled";
  hp: number;
  max_hp: number;
  started_at: number;
  ends_at: number;
  ended_at?: number;
  /** ล่อไก่อยู่ (ตีแรง ×2) ถึงเมื่อไร */
  chicken?: { by: string; until: number } | null;
  /** คนที่ตีพร้อมกันใน 15 วิล่าสุด (≥3 = รุมยำ) */
  combo?: number;
  /** คลั่งแล้ว (เลือดต่ำกว่าครึ่ง) */
  raged?: boolean;
  /** ตารางคนตีแรงสุด */
  top: { name: string; dmg: number }[];
  champion?: { name: string; snowman_id: string | null; dmg: number } | null;
  last_hit?: string | null;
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
export type SantaItem = "hairdryer" | "hot_water" | "extra_shield" | "mitten" | "rocket" | "fire" | "chicken";
export type Inventory = Record<SantaItem, number>;

export interface Identity {
  uuid: string;
  name: string;
  dept: string;
}
