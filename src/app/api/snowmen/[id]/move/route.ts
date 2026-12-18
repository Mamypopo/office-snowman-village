import { NextRequest } from "next/server";
import { handleError, isUuid, json, keys, redis, supabaseAdmin } from "@/lib/server";
import { MOVE_COOLDOWN_SEC, placeProblem } from "@/lib/constants";

/** ย้ายที่ยืนตุ๊กตาของตัวเอง (ย้ายได้ทุก 10 นาที) */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const body = await req.json().catch(() => ({}));
    const player_uuid = body.player_uuid;
    const x = Number(body.pos_x);
    const y = Number(body.pos_y);
    if (!isUuid(id) || !isUuid(player_uuid)) return json({ error: "ข้อมูลไม่ถูกต้อง" }, 400);

    const db = supabaseAdmin();
    const { data: rows, error } = await db.from("snowmen").select("id, owner_uuid, pos_x, pos_y, status");
    if (error) throw error;
    const me = rows?.find((r) => r.id === id);
    if (!me) return json({ error: "ไม่พบตุ๊กตาตัวนี้" }, 404);
    if (me.owner_uuid !== player_uuid) return json({ error: "ย้ายได้เฉพาะตุ๊กตาของตัวเอง" }, 403);

    const problem = placeProblem(x, y, (rows ?? []).filter((r) => r.id !== id));
    if (problem) return json({ error: problem }, 400);

    const r = redis();
    const cdKey = keys.moveCooldown(id);
    const ok = await r.set(cdKey, "1", { nx: true, ex: MOVE_COOLDOWN_SEC });
    if (!ok) {
      const ttl = Math.max(1, await r.ttl(cdKey));
      return json({ error: `เพิ่งย้ายไป อีก ${Math.ceil(ttl / 60)} นาทีค่อยย้ายใหม่นะ`, cooldown: ttl }, 429);
    }

    const pos = { pos_x: +x.toFixed(2), pos_y: +y.toFixed(2) };
    const { error: upErr } = await db
      .from("snowmen")
      .update({ ...pos, updated_at: new Date().toISOString() })
      .eq("id", id);
    if (upErr) {
      await r.del(cdKey);
      throw upErr;
    }
    return json({ ok: true, ...pos, cooldown: MOVE_COOLDOWN_SEC });
  } catch (e) {
    return handleError(e);
  }
}
