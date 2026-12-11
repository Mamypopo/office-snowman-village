import { NextRequest } from "next/server";
import { clean, getInventory, handleError, isUuid, json, keys, pushTicker, redis, todayTH } from "@/lib/server";
import { DEFENSE_ITEMS, ITEM_INFO, rollSantaItem, SANTA_CLAIM_COOLDOWN_SEC, SANTA_DEFENSE_DAILY } from "@/lib/constants";

/**
 * คลิกโดนซานต้า → สุ่มไอเทมลับ 1 ชิ้น (นับใน Redis ฝั่งเซิร์ฟเวอร์ กันโกง)
 * รับได้ไม่จำกัด แต่ของสายป้องกัน (ถุงมือ + โล่) ได้วันละไม่เกิน SANTA_DEFENSE_DAILY ชิ้น ครบแล้วได้แต่อาวุธ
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

    const defKey = keys.santaDefense(player_uuid, todayTH());
    let item = rollSantaItem();
    let defenseUsed = Number((await r.get(defKey)) ?? 0);
    if (DEFENSE_ITEMS.includes(item)) {
      defenseUsed = await r.incr(defKey);
      if (defenseUsed === 1) await r.expire(defKey, 2 * 86400);
      if (defenseUsed > SANTA_DEFENSE_DAILY) {
        // โควตาของป้องกันวันนี้หมด → คืนตัวนับ แล้วสุ่มใหม่เฉพาะอาวุธ
        defenseUsed = await r.decr(defKey);
        item = rollSantaItem(Math.random, true);
      }
    }

    await r.hincrby(keys.inventory(player_uuid), item, 1);
    const info = ITEM_INFO[item];
    await pushTicker(`🎅 ${player_name} คว้าซานต้าทัน ได้ ${info.emoji} ${info.label}!`);
    return json({
      item,
      inventory: await getInventory(player_uuid),
      defense_left: Math.max(0, SANTA_DEFENSE_DAILY - defenseUsed),
    });
  } catch (e) {
    return handleError(e);
  }
}
