import { NextRequest } from "next/server";
import { consumeItem, handleError, isUuid, json, pushTicker, redis, keys, supabaseAdmin } from "@/lib/server";
import { MAX_SHIELDS } from "@/lib/constants";

/** ใช้ไอเทม "โล่น้ำแข็งสำรอง" กับตุ๊กตาตัวเอง (ซ้อนได้สูงสุด MAX_SHIELDS ชั้น) */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const { player_uuid } = await req.json().catch(() => ({}));
    if (!isUuid(id) || !isUuid(player_uuid)) return json({ error: "ข้อมูลไม่ถูกต้อง" }, 400);

    const db = supabaseAdmin();
    const { data: s } = await db
      .from("snowmen")
      .select("owner_uuid, owner_name, has_shield, shields, status")
      .eq("id", id)
      .maybeSingle();
    if (!s) return json({ error: "ไม่พบตุ๊กตาตัวนี้" }, 404);
    if (s.owner_uuid !== player_uuid) return json({ error: "ใส่โล่ได้เฉพาะตุ๊กตาตัวเอง" }, 403);
    if (s.status === "MELTED") return json({ error: "กู้ชีพตุ๊กตาก่อนแล้วค่อยใส่โล่" }, 400);
    const cur = Math.max(s.shields ?? 0, s.has_shield ? 1 : 0);
    if (cur >= MAX_SHIELDS) return json({ error: `โล่เต็ม ${MAX_SHIELDS} ชั้นแล้ว` }, 400);
    if (!(await consumeItem(player_uuid, "extra_shield"))) return json({ error: "คุณไม่มีโล่สำรอง" }, 400);

    // อัปเดตแบบมีเงื่อนไข: ถ้าระหว่างนี้โล่ถูกปาแตก/เพิ่มจากที่อื่น จะไม่ทับค่ากัน
    const { data: updated, error } = await db
      .from("snowmen")
      .update({ shields: cur + 1, has_shield: true, updated_at: new Date().toISOString() })
      .eq("id", id)
      .eq("shields", s.shields ?? 0)
      .select("shields");
    if (error || !updated?.length) {
      await redis().hincrby(keys.inventory(player_uuid), "extra_shield", 1); // คืนโล่
      if (error) throw error;
      return json({ error: "โล่เพิ่งเปลี่ยน ลองกดอีกครั้งนะ" }, 409);
    }
    await pushTicker(
      cur + 1 >= MAX_SHIELDS
        ? `🛡️🛡️🛡️ ${s.owner_name} ติดโล่น้ำแข็งเต็ม ${MAX_SHIELDS} ชั้น! ต้องใช้คบเพลิงแล้วมั้ง`
        : `🛡️ ${s.owner_name} ติดโล่น้ำแข็งให้ตุ๊กตา (${cur + 1} ชั้น) ใครจะกล้าปา?`,
    );
    return json({ ok: true, shields: cur + 1 });
  } catch (e) {
    return handleError(e);
  }
}
