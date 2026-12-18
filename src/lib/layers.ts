/**
 * ไฟล์ชิ้นส่วนของตุ๊กตา (เก็บคู่กับรูปใน storage ชื่อเดียวกันแต่ลงท้าย .layers.json)
 * ให้เปิดแก้ไขทีหลังแล้วสติกเกอร์ / รูปที่อัปแปะ ยังเป็นชิ้นที่ลาก ย่อ หมุนได้
 * ส่วน "under" คือหิมะที่ปั้น + เส้นพู่กัน รวมเป็นภาพเดียว (ไม่มีสติกเกอร์)
 */
export interface LayerSticker {
  type: string;
  x: number;
  y: number;
  scale: number;
  rot: number;
}
export interface LayerPhoto {
  w: number;
  h: number;
  src: string;
}
export interface SnowmanLayers {
  v: 1;
  under: string;
  stickers: LayerSticker[];
  photos: Record<string, LayerPhoto>;
}

export const MAX_LAYERS_BYTES = 3 * 1024 * 1024;

const IMG_DATA = /^data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+/=]+$/;
const num = (v: unknown, lo: number, hi: number) => typeof v === "number" && Number.isFinite(v) && v >= lo && v <= hi;

/** ตรวจโครงไฟล์ชิ้นส่วน (ฝั่งเซิร์ฟเวอร์) ไม่ผ่าน = null */
export function parseLayers(text: string): SnowmanLayers | null {
  let d: unknown;
  try {
    d = JSON.parse(text);
  } catch {
    return null;
  }
  if (!d || typeof d !== "object") return null;
  const o = d as Record<string, unknown>;
  if (o.v !== 1 || typeof o.under !== "string" || !IMG_DATA.test(o.under)) return null;
  if (!Array.isArray(o.stickers) || o.stickers.length > 300) return null;
  for (const s of o.stickers as Record<string, unknown>[]) {
    if (!s || typeof s.type !== "string" || s.type.length > 40) return null;
    if (!num(s.x, -50, 400) || !num(s.y, -50, 450) || !num(s.scale, 0.05, 5) || !num(s.rot, -100, 100)) return null;
  }
  if (!o.photos || typeof o.photos !== "object" || Array.isArray(o.photos)) return null;
  const photos = Object.entries(o.photos as Record<string, Record<string, unknown>>);
  if (photos.length > 30) return null;
  for (const [k, p] of photos) {
    if (k.length > 40 || !p || typeof p.src !== "string" || !IMG_DATA.test(p.src)) return null;
    if (!num(p.w, 1, 1000) || !num(p.h, 1, 1000)) return null;
  }
  return o as unknown as SnowmanLayers;
}

/** URL ไฟล์ชิ้นส่วนของรูปตุ๊กตา (รูปเก่าก่อนมีระบบนี้จะไม่มีไฟล์ → โหลดไม่เจอ ใช้รูปแบนแทน) */
export function layersUrlOf(imageUrl: string): string | null {
  if (!/^https?:/.test(imageUrl)) return null;
  const u = imageUrl.replace(/\.(webp|png)(\?.*)?$/, ".layers.json");
  return u === imageUrl ? null : u;
}

/** path ใน bucket ของไฟล์ชิ้นส่วน จาก path รูป */
export const layersPathOf = (imagePath: string) => imagePath.replace(/\.(webp|png)$/, ".layers.json");
