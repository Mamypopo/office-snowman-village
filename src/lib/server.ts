import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { Redis } from "@upstash/redis";
import type { FxEvent, Inventory, SantaItem } from "./types";
import { EMPTY_INVENTORY } from "./constants";

let _supabase: SupabaseClient | null = null;
let _redis: Redis | null = null;

export class ConfigError extends Error {}

export function supabaseAdmin(): SupabaseClient {
  if (_supabase) return _supabase;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new ConfigError("ยังไม่ได้ตั้งค่า NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY ใน .env.local");
  _supabase = createClient(url, key, { auth: { persistSession: false } });
  return _supabase;
}

export function redis(): Redis {
  if (_redis) return _redis;
  // เชื่อม Upstash ผ่าน Vercel Marketplace จะได้ชื่อ KV_REST_API_* แทน รับได้ทั้งสองแบบ
  const url = process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN;
  if (!url || !token)
    throw new ConfigError("ยังไม่ได้ตั้งค่า UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN (หรือ KV_REST_API_URL / KV_REST_API_TOKEN)");
  _redis = new Redis({ url, token });
  return _redis;
}

export const TICKER_KEY = "village:ticker";
export const keys = {
  cooldown: (uuid: string) => `cooldown:attack:${uuid}`,
  like: (uuid: string, id: string, day: string) => `like:${uuid}:${id}:${day}`,
  inventory: (uuid: string) => `inventory:${uuid}`,
  bossCooldown: (uuid: string) => `cooldown:boss:${uuid}`,
  santaClaim: (uuid: string) => `santa:claim:${uuid}`,
  pinFail: (id: string) => `pinfail:${id}`,
  editCooldown: (id: string) => `edit:cooldown:${id}`,
  reviveStart: (id: string) => `revive:start:${id}`,
  moveCooldown: (id: string) => `move:cooldown:${id}`,
};

/** รายการเดียวกันเก็บทั้งข่าว (ข้อความ) และการโจมตี (FX_PREFIX + JSON) → ดึงข้อมูลหมู่บ้านอ่านคำสั่งเดียวได้ทั้งคู่ */
export const TICKER_LEN = 60;
export const FX_PREFIX = "\u0001fx";

export async function pushTicker(message: string) {
  const r = redis();
  await r.lpush(TICKER_KEY, message);
  await r.ltrim(TICKER_KEY, 0, TICKER_LEN - 1);
}

/** บันทึกการโจมตีให้ทุกเครื่องเล่นแอนิเมชันตาม */
export async function pushFx(ev: Omit<FxEvent, "id" | "at">) {
  const full: FxEvent = { id: crypto.randomUUID().slice(0, 8), at: Date.now(), ...ev };
  const r = redis();
  await r.lpush(TICKER_KEY, FX_PREFIX + JSON.stringify(full));
  await r.ltrim(TICKER_KEY, 0, TICKER_LEN - 1);
}

/** แยกรายการในแถบข่าวเป็นข้อความข่าว (15 อันล่าสุด) กับการโจมตี */
export function splitTicker(list: unknown[]): { ticker: string[]; fx: FxEvent[] } {
  const ticker: string[] = [];
  const fx: FxEvent[] = [];
  for (const raw of list) {
    // Upstash แปลง JSON ให้อัตโนมัติถ้าข้อความทั้งก้อนเป็น JSON ได้ ข้อความข่าวปกติจะเป็น string
    const s = typeof raw === "string" ? raw : JSON.stringify(raw);
    if (s.startsWith(FX_PREFIX)) {
      try {
        fx.push(JSON.parse(s.slice(FX_PREFIX.length)) as FxEvent);
      } catch {
        /* ข้าม */
      }
    } else if (ticker.length < 15) ticker.push(s);
  }
  return { ticker, fx: fx.slice(0, 20) };
}

export async function getInventory(uuid: string): Promise<Inventory> {
  const raw = (await redis().hgetall<Record<string, number | string>>(keys.inventory(uuid))) ?? {};
  const inv: Inventory = { ...EMPTY_INVENTORY };
  for (const k of Object.keys(inv) as SantaItem[]) inv[k] = Number(raw[k] ?? 0) || 0;
  return inv;
}

/** ใช้ไอเทม 1 ชิ้น คืน true ถ้ามีของให้ใช้ */
export async function consumeItem(uuid: string, item: SantaItem): Promise<boolean> {
  const r = redis();
  const left = await r.hincrby(keys.inventory(uuid), item, -1);
  if (left < 0) {
    await r.hincrby(keys.inventory(uuid), item, 1);
    return false;
  }
  return true;
}

/** วันที่ตามเวลาไทย YYYY-MM-DD */
export function todayTH(): string {
  return new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
}

export function isUuid(v: unknown): v is string {
  return typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v);
}

export function clean(v: unknown, max: number): string {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}

export function json(data: unknown, status = 200) {
  return Response.json(data, { status });
}

export function handleError(e: unknown) {
  if (e instanceof ConfigError) return json({ error: e.message }, 503);
  console.error(e);
  return json({ error: "เกิดข้อผิดพลาดที่เซิร์ฟเวอร์" }, 500);
}

/** คอลัมน์ที่ดึงจาก DB (ไม่รวม pin_code) */
export const SNOWMAN_COLUMNS =
  "id, owner_uuid, owner_name, department, snowman_name, wish_message, image_url, pos_x, pos_y, hp, max_hp, has_shield, shields, status, last_attacker_name, last_attacker_uuid, likes_count, destroyed_count, times_melted, created_at";

/** เหมือน attackerProblem แต่คืน id ตุ๊กตาของคนโจมตีด้วย (จุดที่ของพุ่งออกมาในแอนิเมชัน) */
export async function attackerCheck(uuid: string) {
  const { data, error } = await supabaseAdmin().from("snowmen").select("id, status").eq("owner_uuid", uuid).maybeSingle();
  if (error) throw error;
  if (!data) return { problem: { error: "ปั้นตุ๊กตาของตัวเองก่อน ถึงจะออกไปปาคนอื่นได้ ☃️", reason: "no_snowman" as const }, snowmanId: null };
  if (data.status === "MELTED")
    return { problem: { error: "ตุ๊กตาของคุณละลายอยู่ ซ้อนก้อนหิมะคืนชีพก่อน ถึงจะออกไปปาได้ ⛄", reason: "melted" as const }, snowmanId: data.id as string };
  return { problem: null, snowmanId: data.id as string };
}

/**
 * คนจะโจมตีได้ต้องมีตุ๊กตาของตัวเองที่ยังยืนอยู่ (ไม่งั้นปาคนอื่นได้ฝ่ายเดียว แต่ไม่มีใครเอาคืนได้)
 * คืนข้อความเหตุผลถ้าโจมตีไม่ได้ · null = โจมตีได้
 */
export async function attackerProblem(uuid: string): Promise<{ error: string; reason: "no_snowman" | "melted" } | null> {
  const { data, error } = await supabaseAdmin().from("snowmen").select("status").eq("owner_uuid", uuid).maybeSingle();
  if (error) throw error;
  if (!data) return { error: "ปั้นตุ๊กตาของตัวเองก่อน ถึงจะออกไปปาคนอื่นได้ ☃️", reason: "no_snowman" };
  if (data.status === "MELTED")
    return { error: "ตุ๊กตาของคุณละลายอยู่ ซ้อนก้อนหิมะคืนชีพก่อน ถึงจะออกไปปาได้ ⛄", reason: "melted" };
  return null;
}
