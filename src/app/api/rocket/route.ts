import { NextRequest } from "next/server";
import { attackerProblem, clean, consumeItem, handleError, isUuid, json, pushFx, pushTicker, supabaseAdmin } from "@/lib/server";
import { rocketTargets, type LayoutItem } from "@/lib/constants";

type RpcResult = { result: "NOT_FOUND" | "ALREADY_MELTED" | "SHIELD_BROKEN" | "HIT" | "MELTED"; hp?: number; owner_name?: string; shields?: number };

/** 🚀 จรวดหิมะถล่มลาน: ยิงใส่จุดบนลาน (เปอร์เซ็นต์ของลาน) ทุกตัวในวงโดน */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const player_uuid = body.player_uuid;
    const player_name = clean(body.player_name, 40) || "นักปาลึกลับ";
    const x = Number(body.x);
    const y = Number(body.y);
    if (!isUuid(player_uuid) || !Number.isFinite(x) || !Number.isFinite(y) || x < 0 || x > 100 || y < 0 || y > 100)
      return json({ error: "ข้อมูลไม่ถูกต้อง" }, 400);

    const gate = await attackerProblem(player_uuid);
    if (gate) return json(gate, 403);

    const db = supabaseAdmin();
    // เรียงแบบเดียวกับ /api/village เพื่อให้ตำแหน่งบนลานตรงกับที่ทุกคนเห็น
    const { data, error } = await db
      .from("snowmen")
      .select("id, owner_uuid, pos_x, pos_y, status, likes_count, created_at")
      .order("created_at", { ascending: true });
    if (error) throw error;
    const rows = (data ?? []) as (LayoutItem & { owner_uuid: string })[];
    const mine = rows.find((r) => r.owner_uuid === player_uuid);
    const targets = rocketTargets(rows, { x, y }, mine?.id);

    if (!(await consumeItem(player_uuid, "rocket"))) return json({ error: "คุณไม่มีจรวด ไปจับซานต้าก่อน!" }, 400);

    const results = await Promise.all(
      targets.map(async (t) => {
        const { data: r, error: e } = await db.rpc("attack_snowman", {
          p_id: t.id,
          p_damage: t.damage,
          p_attacker_uuid: player_uuid,
          p_attacker_name: player_name,
        });
        if (e) return null;
        const res = r as RpcResult;
        if (res.result === "NOT_FOUND" || res.result === "ALREADY_MELTED") return null;
        return { id: t.id, damage: t.damage, result: res.result, hp: res.hp ?? 0, owner_name: res.owner_name ?? "", shields: res.shields ?? 0 };
      }),
    );
    const hits = results.filter((r): r is NonNullable<typeof r> => !!r);

    const melted = hits.filter((h) => h.result === "MELTED").length;
    await pushFx({ by: player_name, from: mine?.id ?? null, to: "", w: "rocket", x, y, hits: hits.map((h) => ({ id: h.id, r: h.result, d: h.damage })) });
    await pushTicker(
      hits.length === 0
        ? `🚀 ${player_name} ยิงจรวดหิมะลงลาน… แต่ไม่โดนใครเลย 😅`
        : `🚀💥 ${player_name} ยิงจรวดถล่มลาน! โดน ${hits.length} ตัว${melted ? ` ละลายคาที่ ${melted} ตัว!` : ""}`,
    );
    return json({ hits });
  } catch (e) {
    return handleError(e);
  }
}
