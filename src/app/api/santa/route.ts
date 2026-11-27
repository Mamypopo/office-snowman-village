import { NextRequest } from "next/server";
import { clean, getInventory, handleError, isUuid, json, keys, pushTicker, redis } from "@/lib/server";
import { ITEM_INFO, SANTA_CLAIM_COOLDOWN_SEC } from "@/lib/constants";
import type { SantaItem } from "@/lib/types";

const DROP_TABLE: [SantaItem, number][] = [
  ["hairdryer", 45],
  ["extra_shield", 35],
  ["hot_water", 20],
];

function roll(): SantaItem {
  let n = Math.random() * 100;
  for (const [item, w] of DROP_TABLE) {
    n -= w;
    if (n < 0) return item;
  }
  return "hairdryer";
}

/** คลิกโดนซานต้า → สุ่มไอเทมลับ 1 ชิ้น (นับจำนวนใน Redis ฝั่งเซิร์ฟเวอร์ กันโกง) */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const player_uuid = body.player_uuid;
    const player_name = clean(body.player_name, 40) || "ใครบางคน";
    if (!isUuid(player_uuid)) return json({ error: "ข้อมูลไม่ถูกต้อง" }, 400);

    const r = redis();
    const ok = await r.set(keys.santaClaim(player_uuid), "1", { nx: true, ex: SANTA_CLAIM_COOLDOWN_SEC });
    if (!ok) return json({ error: "ซานต้าเพิ่งให้ของคุณไป รอรอบหน้านะ 🎅" }, 429);

    const item = roll();
    await r.hincrby(keys.inventory(player_uuid), item, 1);
    const info = ITEM_INFO[item];
    await pushTicker(`🎅 ${player_name} คว้าซานต้าทัน ได้ ${info.emoji} ${info.label}!`);
    return json({ item, inventory: await getInventory(player_uuid) });
  } catch (e) {
    return handleError(e);
  }
}
