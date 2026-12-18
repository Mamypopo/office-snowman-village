import { NextRequest } from "next/server";
import { REVIVE_MIN_MS } from "@/lib/constants";
import { handleError, isUuid, json, keys, pushTicker, redis, supabaseAdmin } from "@/lib/server";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const { player_uuid, pin_code, start, game } = await req.json().catch(() => ({}));
    if (!isUuid(id)) return json({ error: "ข้อมูลไม่ถูกต้อง" }, 400);

    const db = supabaseAdmin();
    const { data: s } = await db
      .from("snowmen")
      .select("owner_uuid, owner_name, department, snowman_name, pin_code, max_hp, status")
      .eq("id", id)
      .maybeSingle();
    if (!s) return json({ error: "ไม่พบตุ๊กตาตัวนี้" }, 404);

    let viaPin = false;
    if (s.owner_uuid !== player_uuid) {
      if (typeof pin_code !== "string" || !/^\d{4}$/.test(pin_code))
        return json({ error: "ต้องเป็นเจ้าของ หรือใส่ PIN 4 หลักให้ถูกต้อง" }, 403);
      const r = redis();
      const failKey = keys.pinFail(id);
      const fails = Number((await r.get(failKey)) ?? 0);
      if (fails >= 5) return json({ error: "ใส่ PIN ผิดหลายครั้งเกินไป รอ 10 นาทีนะ" }, 429);
      if (pin_code !== s.pin_code) {
        await r.incr(failKey);
        await r.expire(failKey, 600);
        return json({ error: "PIN ไม่ถูกต้อง" }, 403);
      }
      await r.del(failKey);
      viaPin = true;
    }

    const wasMelted = s.status === "MELTED";
    const r = redis();
    const startKey = keys.reviveStart(id);

    // เริ่มมินิเกมซ้อนก้อนหิมะ: จดเวลาไว้ (เล่นใหม่กี่รอบก็นับจากครั้งแรก ถ้าเกิน 5 นาทีค่อยเริ่มนับใหม่)
    if (start === true) {
      if (!wasMelted) return json({ error: "ตุ๊กตายังไม่ละลาย ไม่ต้องปั้นคืนชีพ" }, 400);
      const prev = Number(await r.get(startKey));
      if (!prev || Date.now() - prev > 300_000) await r.set(startKey, String(Date.now()), { ex: 600 });
      return json({ ok: true, started: true });
    }

    // คืนชีพได้เฉพาะตอนเล่นมินิเกมจบ (ยืนยัน PIN อย่างเดียวแค่ได้ตัวตนคืน ยังต้องไปเล่นเกม)
    let revived = false;
    if (wasMelted && game === true) {
      const t = Number(await r.get(startKey));
      if (!t || Date.now() - t < REVIVE_MIN_MS)
        return json({ error: "ซ้อนก้อนหิมะให้ครบก่อนนะ ⛄" }, 400);
      const { error } = await db
        .from("snowmen")
        .update({ hp: s.max_hp, status: "ALIVE", updated_at: new Date().toISOString() })
        .eq("id", id)
        .eq("status", "MELTED");
      if (error) throw error;
      await r.del(startKey);
      revived = true;
      await pushTicker(`✨ ${s.owner_name} ซ้อนก้อนหิมะปั้น "${s.snowman_name}" คืนชีพแล้ว! ระวังโดนเอาคืนนะ!`);
    }

    // ยืนยันด้วย PIN สำเร็จ → ส่งตัวตนเดิมกลับ ให้เครื่องนี้เล่นต่อในชื่อเดิมได้
    return json({
      ok: true,
      revived,
      identity: viaPin ? { uuid: s.owner_uuid, name: s.owner_name, dept: s.department } : undefined,
    });
  } catch (e) {
    return handleError(e);
  }
}
