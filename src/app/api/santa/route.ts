import { NextRequest } from "next/server";
import { clean, getInventory, handleError, isUuid, json, keys, pushTicker, redis, todayTH } from "@/lib/server";
import { ITEM_INFO, rollSantaItem, SANTA_CLAIM_COOLDOWN_SEC, SANTA_DAILY_LIMIT } from "@/lib/constants";

/** คลิกโดนซานต้า → สุ่มไอเทมลับ 1 ชิ้น (นับจำนวนใน Redis ฝั่งเซิร์ฟเวอร์ กันโกง) วันละไม่เกิน SANTA_DAILY_LIMIT ชิ้น */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const player_uuid = body.player_uuid;
    const player_name = clean(body.player_name, 40) || "ใครบางคน";
    if (!isUuid(player_uuid)) return json({ error: "ข้อมูลไม่ถูกต้อง" }, 400);

    const r = redis();
    const dayKey = keys.santaDaily(player_uuid, todayTH());
    const got = Number((await r.get(dayKey)) ?? 0);
    if (got >= SANTA_DAILY_LIMIT)
      return json({ error: `วันนี้รับของจากซานต้าครบ ${SANTA_DAILY_LIMIT} ชิ้นแล้ว พรุ่งนี้มาใหม่นะ 🎅`, santa_left: 0 }, 429);

    const ok = await r.set(keys.santaClaim(player_uuid), "1", { nx: true, ex: SANTA_CLAIM_COOLDOWN_SEC });
    if (!ok) return json({ error: "ซานต้าเพิ่งให้ของคุณไป รอรอบหน้านะ 🎅" }, 429);

    const count = await r.incr(dayKey);
    if (count === 1) await r.expire(dayKey, 2 * 86400);
    if (count > SANTA_DAILY_LIMIT) {
      // กดพร้อมกันหลายแท็บจนเกินโควตา → คืนค่า
      await r.decr(dayKey);
      return json({ error: `วันนี้รับของจากซานต้าครบ ${SANTA_DAILY_LIMIT} ชิ้นแล้ว พรุ่งนี้มาใหม่นะ 🎅`, santa_left: 0 }, 429);
    }

    const item = rollSantaItem();
    await r.hincrby(keys.inventory(player_uuid), item, 1);
    const info = ITEM_INFO[item];
    await pushTicker(`🎅 ${player_name} คว้าซานต้าทัน ได้ ${info.emoji} ${info.label}!`);
    return json({ item, inventory: await getInventory(player_uuid), santa_left: SANTA_DAILY_LIMIT - count });
  } catch (e) {
    return handleError(e);
  }
}
