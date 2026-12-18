import { NextRequest } from "next/server";
import { clean, consumeItem, handleError, isUuid, json, keys, pushTicker, redis, supabaseAdmin } from "@/lib/server";
import { MITTEN_HEAL } from "@/lib/constants";

/** ใช้ "ถุงมือปั้นหิมะ" เติม HP ให้ตุ๊กตาตัวไหนก็ได้ (ของตัวเองหรือช่วยเพื่อน · ต้องยังไม่ละลาย) */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const body = await req.json().catch(() => ({}));
    const player_uuid = body.player_uuid;
    const player_name = clean(body.player_name, 40) || "ใครบางคน";
    if (!isUuid(id) || !isUuid(player_uuid)) return json({ error: "ข้อมูลไม่ถูกต้อง" }, 400);

    const db = supabaseAdmin();
    const { data: s } = await db.from("snowmen").select("owner_uuid, owner_name, hp, max_hp, status").eq("id", id).maybeSingle();
    if (!s) return json({ error: "ไม่พบตุ๊กตาตัวนี้" }, 404);
    if (s.status === "MELTED") return json({ error: "ละลายไปแล้ว ต้องกู้ชีพก่อนนะ" }, 400);
    if (s.hp >= s.max_hp) return json({ error: "ตุ๊กตาเลือดเต็มอยู่แล้ว เก็บถุงมือไว้ก่อน" }, 400);
    const helping = s.owner_uuid !== player_uuid;
    if (!(await consumeItem(player_uuid, "mitten"))) return json({ error: "คุณไม่มีถุงมือปั้นหิมะ" }, 400);

    try {
      // อัปเดตแบบกันชนกับคนที่กำลังปาใส่: แก้เฉพาะเมื่อ HP ยังเท่าที่อ่านมา
      let cur = s;
      for (let i = 0; i < 5; i++) {
        if (cur.status === "MELTED") {
          await redis().hincrby(keys.inventory(player_uuid), "mitten", 1);
          return json({ error: "โดนปาละลายไปก่อนเติมทัน! 😱 (คืนถุงมือให้แล้ว)" }, 409);
        }
        const hp = Math.min(cur.max_hp, cur.hp + MITTEN_HEAL);
        const { data: upd, error } = await db
          .from("snowmen")
          .update({ hp, updated_at: new Date().toISOString() })
          .eq("id", id)
          .eq("hp", cur.hp)
          .eq("status", "ALIVE")
          .select("id");
        if (error) throw error;
        if (upd?.length) {
          await pushTicker(
            helping
              ? `🤝 ${player_name} ปั้นหิมะช่วยตุ๊กตาของ ${s.owner_name} +${hp - cur.hp} HP กลับมา ${hp} HP!`
              : `🧤 ${s.owner_name} ปั้นหิมะเติมตุ๊กตาจนแข็งแรง กลับมา ${hp} HP!`,
          );
          return json({ hp });
        }
        const { data: again } = await db.from("snowmen").select("owner_uuid, owner_name, hp, max_hp, status").eq("id", id).maybeSingle();
        if (!again) {
          await redis().hincrby(keys.inventory(player_uuid), "mitten", 1);
          return json({ error: "ไม่พบตุ๊กตาตัวนี้" }, 404);
        }
        cur = again;
      }
      throw new Error("heal: too much contention");
    } catch (e) {
      // ใช้ไม่สำเร็จ → คืนถุงมือ
      await redis().hincrby(keys.inventory(player_uuid), "mitten", 1).catch(() => {});
      throw e;
    }
  } catch (e) {
    return handleError(e);
  }
}
