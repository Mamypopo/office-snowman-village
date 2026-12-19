import { NextRequest } from "next/server";
import { handleError, isUuid, json, redis } from "@/lib/server";
import { BK } from "@/lib/bossServer";

export const dynamic = "force-dynamic";

/** ของรางวัลจากการปราบบอสรอบนี้ของผู้เล่นคนนี้ (หน้าเว็บเรียกครั้งเดียวต่อรอบ เพื่อขึ้นแจ้งเตือน) */
export async function GET(req: NextRequest) {
  try {
    const player = req.nextUrl.searchParams.get("player");
    const id = req.nextUrl.searchParams.get("id") ?? "";
    if (!isUuid(player) || !/^\d{4}-\d{2}-\d{2}@\d{1,2}$/.test(id)) return json({ error: "ข้อมูลไม่ถูกต้อง" }, 400);
    const raw = await redis().hget<unknown>(BK.reward(id), player);
    const reward = typeof raw === "string" ? JSON.parse(raw) : (raw ?? null);
    return json({ reward });
  } catch (e) {
    return handleError(e);
  }
}
