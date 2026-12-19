import { NextRequest } from "next/server";
import { clean, getInventory, handleError, isUuid, json, keys, pushTicker, redis } from "@/lib/server";
import { rollSantaBag, SANTA_CLAIM_COOLDOWN_SEC, santaTicker } from "@/lib/constants";
import { BOSS, type BossState } from "@/lib/boss";
import { BK } from "@/lib/bossServer";

/**
 * คลิกโดนซานต้า → สุ่มไอเทมลับ (นับใน Redis ฝั่งเซิร์ฟเวอร์ กันโกง) · รับได้ไม่จำกัด สุ่มตามน้ำหนักล้วนๆ
 * ปกติได้ 1 ชิ้น · ถุงใหญ่ (1/10) ได้ 2 ชิ้น · ถุงยักษ์ (1/50) ได้ 3 ชิ้น
 * ช่วงบอสไอเนสร่างยักษ์โผล่: มีโอกาส 30% ได้ 🍗 ไก่ทอดแถม
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const player_uuid = body.player_uuid;
    const player_name = clean(body.player_name, 40) || "ใครบางคน";
    if (!isUuid(player_uuid)) return json({ error: "ข้อมูลไม่ถูกต้อง" }, 400);

    const r = redis();
    const ok = await r.set(keys.santaClaim(player_uuid), "1", { nx: true, ex: SANTA_CLAIM_COOLDOWN_SEC });
    if (!ok) return json({ error: "ซานต้าเพิ่งให้ของคุณไป รอรอบหน้านะ 🎅" }, 429);

    const items = rollSantaBag();
    const boss = await r.get<BossState>(BK.state);
    if (boss?.phase === "active" && Date.now() < boss.ends_at && Math.random() < BOSS.chicken.santaChance) items.push("chicken");
    for (const item of items) await r.hincrby(keys.inventory(player_uuid), item, 1);
    await pushTicker(santaTicker(player_name, items));
    // item = ชิ้นแรก (เผื่อหน้าเว็บเวอร์ชันเก่าที่ยังเปิดค้างอยู่)
    return json({ item: items[0], items, inventory: await getInventory(player_uuid) });
  } catch (e) {
    return handleError(e);
  }
}
