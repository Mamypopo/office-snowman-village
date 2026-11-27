import { NextRequest } from "next/server";
import { handleError, isUuid, json, keys, redis, supabaseAdmin, todayTH } from "@/lib/server";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const { player_uuid } = await req.json().catch(() => ({}));
    if (!isUuid(id) || !isUuid(player_uuid)) return json({ error: "ข้อมูลไม่ถูกต้อง" }, 400);

    const db = supabaseAdmin();
    const { data: target } = await db.from("snowmen").select("owner_uuid").eq("id", id).maybeSingle();
    if (!target) return json({ error: "ไม่พบตุ๊กตาตัวนี้" }, 404);
    if (target.owner_uuid === player_uuid) return json({ error: "กดไลก์ตัวเองไม่ได้นะ 😆" }, 400);

    const ok = await redis().set(keys.like(player_uuid, id, todayTH()), "1", { nx: true, ex: 86400 });
    if (!ok) return json({ error: "วันนี้กดไลก์ตัวนี้ไปแล้ว พรุ่งนี้มาใหม่นะ" }, 429);

    const { data: likes, error } = await db.rpc("like_snowman", { p_id: id });
    if (error) throw error;
    return json({ likes_count: likes });
  } catch (e) {
    return handleError(e);
  }
}
