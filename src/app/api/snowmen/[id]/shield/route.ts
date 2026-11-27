import { NextRequest } from "next/server";
import { consumeItem, handleError, isUuid, json, pushTicker, supabaseAdmin } from "@/lib/server";

/** ใช้ไอเทม "โล่น้ำแข็งสำรอง" กับตุ๊กตาตัวเอง */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const { player_uuid } = await req.json().catch(() => ({}));
    if (!isUuid(id) || !isUuid(player_uuid)) return json({ error: "ข้อมูลไม่ถูกต้อง" }, 400);

    const db = supabaseAdmin();
    const { data: s } = await db
      .from("snowmen")
      .select("owner_uuid, owner_name, has_shield, status")
      .eq("id", id)
      .maybeSingle();
    if (!s) return json({ error: "ไม่พบตุ๊กตาตัวนี้" }, 404);
    if (s.owner_uuid !== player_uuid) return json({ error: "ใส่โล่ได้เฉพาะตุ๊กตาตัวเอง" }, 403);
    if (s.status === "MELTED") return json({ error: "กู้ชีพตุ๊กตาก่อนแล้วค่อยใส่โล่" }, 400);
    if (s.has_shield) return json({ error: "ตุ๊กตามีโล่อยู่แล้ว" }, 400);
    if (!(await consumeItem(player_uuid, "extra_shield"))) return json({ error: "คุณไม่มีโล่สำรอง" }, 400);

    const { error } = await db
      .from("snowmen")
      .update({ has_shield: true, updated_at: new Date().toISOString() })
      .eq("id", id);
    if (error) throw error;
    await pushTicker(`🛡️ ${s.owner_name} ติดโล่น้ำแข็งให้ตุ๊กตา ใครจะกล้าปา?`);
    return json({ ok: true });
  } catch (e) {
    return handleError(e);
  }
}
