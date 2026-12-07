import { NextRequest } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { handleError, isUuid, json, keys, redis, supabaseAdmin, todayTH } from "@/lib/server";

/**
 * บวก/ลบยอดหัวใจแบบกันชนกัน: อัปเดตเฉพาะเมื่อค่ายังเท่าที่อ่านมา (มีคนกดพร้อมกันก็อ่านใหม่)
 *
 * ขึ้นแท่น Top 3 เป็นแค่เกียรติยศ ไม่ได้เลือด/เกราะเพิ่ม จึงไม่เรียก like_snowman / refresh_top3
 * ใน DB แล้ว (สองฟังก์ชันนั้นจะให้ max_hp 300 + ฮีล 200 ซึ่งเอาไปวนฮีลฟรีได้)
 */
async function bumpLikes(db: SupabaseClient, id: string, delta: 1 | -1): Promise<number | null> {
  for (let i = 0; i < 5; i++) {
    const { data: row, error } = await db.from("snowmen").select("likes_count").eq("id", id).maybeSingle();
    if (error) throw error;
    if (!row) return null;
    const next = Math.max(0, row.likes_count + delta);
    const { data: upd, error: e2 } = await db
      .from("snowmen")
      .update({ likes_count: next, updated_at: new Date().toISOString() })
      .eq("id", id)
      .eq("likes_count", row.likes_count)
      .select("id");
    if (e2) throw e2;
    if (upd?.length) {
      await flattenPodiumHp(db);
      return next;
    }
  }
  throw new Error("likes: too much contention");
}

/** ล้างโบนัสเก่าของแท่นอันดับ (max_hp 300) ให้ทุกตัวกลับเป็น 100 HP เท่ากัน (ปกติไม่มีแถวให้แก้) */
async function flattenPodiumHp(db: SupabaseClient) {
  const now = new Date().toISOString();
  const a = await db.from("snowmen").update({ hp: 100, max_hp: 100, updated_at: now }).gt("max_hp", 100).gt("hp", 100);
  if (a.error) throw a.error;
  const b = await db.from("snowmen").update({ max_hp: 100, updated_at: now }).gt("max_hp", 100);
  if (b.error) throw b.error;
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const { player_uuid } = await req.json().catch(() => ({}));
    if (!isUuid(id) || !isUuid(player_uuid)) return json({ error: "ข้อมูลไม่ถูกต้อง" }, 400);

    const db = supabaseAdmin();
    const { data: target } = await db.from("snowmen").select("owner_uuid").eq("id", id).maybeSingle();
    if (!target) return json({ error: "ไม่พบตุ๊กตาตัวนี้" }, 404);
    if (target.owner_uuid === player_uuid) return json({ error: "กดไลก์ตัวเองไม่ได้นะ 😆" }, 400);

    const key = keys.like(player_uuid, id, todayTH());
    const ok = await redis().set(key, "1", { nx: true, ex: 86400 });
    if (!ok) return json({ error: "วันนี้กดไลก์ตัวนี้ไปแล้ว พรุ่งนี้มาใหม่นะ" }, 429);

    try {
      const likes = await bumpLikes(db, id, 1);
      if (likes === null) return json({ error: "ไม่พบตุ๊กตาตัวนี้" }, 404);
      return json({ likes_count: likes });
    } catch (e) {
      // บวกไม่สำเร็จ → คืนโควตาให้กดใหม่ได้
      await redis().del(key).catch(() => {});
      throw e;
    }
  } catch (e) {
    return handleError(e);
  }
}

/** ยกเลิกหัวใจที่กดให้ตัวนี้ "วันนี้" (หัวใจของวันก่อนๆ ยกเลิกไม่ได้ เพราะเก็บประวัติแค่รายวัน) */
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const { player_uuid } = await req.json().catch(() => ({}));
    if (!isUuid(id) || !isUuid(player_uuid)) return json({ error: "ข้อมูลไม่ถูกต้อง" }, 400);

    const key = keys.like(player_uuid, id, todayTH());
    const removed = await redis().del(key);
    if (!removed) return json({ error: "วันนี้ยังไม่ได้ส่งหัวใจให้ตัวนี้" }, 409);

    try {
      const likes = await bumpLikes(supabaseAdmin(), id, -1);
      if (likes === null) return json({ error: "ไม่พบตุ๊กตาตัวนี้" }, 404);
      return json({ likes_count: likes });
    } catch (e) {
      // ลดไม่สำเร็จ → คืนสถานะ "กดแล้ว" เพื่อไม่ให้กดซ้ำได้ฟรี
      await redis().set(key, "1", { ex: 86400 }).catch(() => {});
      throw e;
    }
  } catch (e) {
    return handleError(e);
  }
}
