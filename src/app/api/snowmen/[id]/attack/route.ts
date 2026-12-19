import { NextRequest } from "next/server";
import { attackerCheck, clean, consumeItem, handleError, isUuid, json, keys, pushFx, pushTicker, redis, supabaseAdmin } from "@/lib/server";
import { ATTACK_COOLDOWN_SEC, PIERCE_WEAPONS, WEAPON_DAMAGE } from "@/lib/constants";
import type { WeaponType } from "@/lib/types";

const WEAPONS = Object.keys(WEAPON_DAMAGE) as WeaponType[];

type AttackResult = {
  result: "NOT_FOUND" | "ALREADY_MELTED" | "SHIELD_BROKEN" | "HIT" | "MELTED";
  hp?: number;
  max_hp?: number;
  owner_name?: string;
  snowman_name?: string;
  shields?: number;
  /** จำนวนชั้นโล่ที่คบเพลิงเผาทิ้ง */
  burned?: number;
};

/** แถบข่าวลงแค่ตอนละลาย (การปาทั่วไปทุกคนเห็นเป็นแอนิเมชันบนลานแล้ว) */
function tickerMessage(attacker: string, weapon: WeaponType, r: AttackResult) {
  const victim = `ตุ๊กตาของ ${r.owner_name}`;
  if (r.result === "MELTED") {
    if (weapon === "fire") return `🔥 ${attacker} เอาคบเพลิงลน${victim}${r.burned ? ` เผาโล่ ${r.burned} ชั้นวอดวาย` : ""} ละลายคาที่!`;
    if (weapon === "hot_water") return `🚨 ${attacker} เอาถังน้ำร้อนสาด${victim} ละลายคาหน้าตึก!`;
    if (weapon === "hairdryer") return `🚨 ${attacker} เอาไดร์เป่า${victim} จนละลายเป็นแอ่งน้ำ!`;
    return `🚨 ${attacker} ปาหิมะถล่ม${victim} พังยับเยิน!`;
  }
  return null;
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const body = await req.json().catch(() => ({}));
    const player_uuid = body.player_uuid;
    const player_name = clean(body.player_name, 40) || "นักปาลึกลับ";
    const weapon = body.weapon_type as WeaponType;
    if (!isUuid(id) || !isUuid(player_uuid) || !WEAPONS.includes(weapon))
      return json({ error: "ข้อมูลไม่ถูกต้อง" }, 400);

    const db = supabaseAdmin();
    const { data: target } = await db.from("snowmen").select("owner_uuid, status").eq("id", id).maybeSingle();
    if (!target) return json({ error: "ไม่พบตุ๊กตาตัวนี้" }, 404);
    if (target.owner_uuid === player_uuid) return json({ error: "อย่าปาใส่ตัวเองสิ!" }, 400);
    if (target.status === "MELTED") return json({ error: "ตัวนี้ละลายไปแล้ว ปล่อยเขาไปเถอะ" }, 400);
    const { problem: gate, snowmanId: mineId } = await attackerCheck(player_uuid);
    if (gate) return json(gate, 403);

    const r = redis();
    const cdKey = keys.cooldown(player_uuid);
    if (weapon === "snowball") {
      const ok = await r.set(cdKey, "1", { nx: true, ex: ATTACK_COOLDOWN_SEC });
      if (!ok) {
        const ttl = await r.ttl(cdKey);
        return json({ error: "กำลังปั้นลูกบอลหิมะลูกใหม่...", cooldown: Math.max(ttl, 1) }, 429);
      }
    } else if (!(await consumeItem(player_uuid, weapon))) {
      return json({ error: "คุณไม่มีอาวุธชิ้นนี้ ไปจับซานต้าก่อน!" }, 400);
    }

    const { data, error } = await db.rpc("attack_snowman", {
      p_id: id,
      p_damage: WEAPON_DAMAGE[weapon],
      p_attacker_uuid: player_uuid,
      p_attacker_name: player_name,
      p_pierce: PIERCE_WEAPONS.includes(weapon),
    });
    if (error) throw error;
    const result = data as AttackResult;

    if (result.result === "NOT_FOUND" || result.result === "ALREADY_MELTED") {
      // คืนคูลดาวน์/อาวุธ ถ้าโจมตีไม่สำเร็จ
      if (weapon === "snowball") await r.del(cdKey);
      else await r.hincrby(keys.inventory(player_uuid), weapon, 1);
      return json({ error: "ตัวนี้ละลายไปแล้ว", ...result }, 409);
    }

    const msg = tickerMessage(player_name, weapon, result);
    if (msg) await pushTicker(msg);
    await pushFx({ by: player_name, from: mineId, to: id, w: weapon, r: result.result, d: WEAPON_DAMAGE[weapon] });
    return json({
      ...result,
      damage: WEAPON_DAMAGE[weapon],
      cooldown: weapon === "snowball" ? ATTACK_COOLDOWN_SEC : 0,
    });
  } catch (e) {
    return handleError(e);
  }
}
