import { NextRequest } from "next/server";
import { attackerCheck, clean, consumeItem, handleError, isUuid, json, keys, pushFx, pushTicker, redis } from "@/lib/server";
import { BOSS, BOSS_WEAPONS, bossBaseDamage, bossMultiplier, bossTicker, buttWindow, type BossState, type BossWeapon } from "@/lib/boss";
import { BK, bossPee, dmgMember, finishBoss, refreshTop } from "@/lib/bossServer";

export const dynamic = "force-dynamic";

/**
 * ตีบอสไอเนสร่างยักษ์ (หรือโยนไก่ล่อ)
 * ดาเมจ × ก้นโผล่ (×3) × ล่อไก่ (×2) × รุมยำ (×1.5) · เลือดลดแบบ atomic (DECRBY) คนที่ทำเลือดข้าม 0 = ตีตัวสุดท้าย
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const player_uuid = body.player_uuid;
    const player_name = clean(body.player_name, 40) || "นักปาลึกลับ";
    const weapon = body.weapon as BossWeapon;
    if (!isUuid(player_uuid) || !BOSS_WEAPONS.includes(weapon)) return json({ error: "ข้อมูลไม่ถูกต้อง" }, 400);

    const r = redis();
    const [st, chickenRaw] = await r.mget<[BossState | null, { by: string; until: number } | null]>(BK.state, BK.chicken);
    const now = Date.now();
    if (!st || st.phase !== "active" || now >= st.ends_at) return json({ error: "ตอนนี้ไม่มีบอสให้ตีแล้ว" }, 409);

    const { problem, snowmanId } = await attackerCheck(player_uuid);
    if (problem) return json(problem, 403);

    // 🍗 โยนไก่ล่อ: บอสมัวกิน 30 วิ ทุกคนตีแรง ×2
    if (weapon === "chicken") {
      const until = now + BOSS.chicken.durMs;
      if (!(await r.set(BK.chicken, { by: player_name, until }, { nx: true, px: BOSS.chicken.durMs })))
        return json({ error: "ไอเนสยังกินไก่ชิ้นเดิมไม่หมดเลย เก็บไว้ใช้รอบหน้านะ" }, 409);
      if (!(await consumeItem(player_uuid, "chicken"))) {
        await r.del(BK.chicken);
        return json({ error: "คุณไม่มีไก่ทอด ไปจับซานต้าตอนบอสโผล่ก่อน!" }, 400);
      }
      await pushFx({ by: player_name, from: snowmanId, to: "boss", w: "chicken" });
      await pushTicker(bossTicker("chicken", player_name));
      return json({ chicken: { by: player_name, until } });
    }

    if (weapon === "snowball") {
      const cd = keys.bossCooldown(player_uuid);
      if (!(await r.set(cd, "1", { nx: true, ex: BOSS.snowballCooldownSec }))) {
        const ttl = await r.ttl(cd);
        return json({ error: "กำลังปั้นลูกใหม่...", cooldown: Math.max(ttl, 1) }, 429);
      }
    } else if (!(await consumeItem(player_uuid, weapon))) {
      return json({ error: "คุณไม่มีอาวุธชิ้นนี้ ไปจับซานต้าก่อน!" }, 400);
    }

    // 👊 รุมยำ: นับคนที่ตีใน 15 วิล่าสุด
    const p = r.pipeline();
    p.zadd(BK.recent, { score: now, member: player_uuid });
    p.zremrangebyscore(BK.recent, 0, now - BOSS.combo.windowMs);
    p.zcard(BK.recent);
    const [, , people] = (await p.exec()) as [unknown, unknown, number];
    if (people >= BOSS.combo.people) await r.set(BK.combo, people, { px: BOSS.combo.windowMs });

    const butt = buttWindow(st.started_at, now).active;
    const chicken = !!chickenRaw && chickenRaw.until > now;
    const { mult, tags } = bossMultiplier({ butt, chicken, combo: people });
    const damage = Math.round(bossBaseDamage(weapon) * mult);

    const hp = await r.decrby(BK.hp, damage);
    const myTotal = await r.zincrby(BK.dmg, damage, dmgMember(player_uuid, player_name));
    await refreshTop();
    await pushFx({ by: player_name, from: snowmanId, to: "boss", w: weapon, d: damage, mult });

    const prev = hp + damage;
    // 😡 คลั่ง: เลือดลงถึงครึ่ง ฉี่ใส่ 3 ตัวทันที
    if (hp > 0 && prev > st.max_hp / 2 && hp <= st.max_hp / 2 && (await r.set(`boss:rage:${st.id}`, "1", { nx: true, ex: 86400 }))) {
      const cur = (await r.get<BossState>(BK.state)) ?? st;
      await r.set(BK.state, { ...cur, raged: true });
      const victims = await bossPee(BOSS.rage.victims);
      await pushTicker(bossTicker("rage", victims.join(", ") || "ใครก็ไม่รู้"));
    }
    // 🏆 ตีตัวสุดท้าย
    let killed = false;
    if (hp <= 0 && prev > 0) {
      killed = true;
      await finishBoss(st, "won", { uuid: player_uuid, name: player_name });
    }

    return json({
      damage,
      mult,
      tags,
      hp: Math.max(0, hp),
      max_hp: st.max_hp,
      my_total: Math.round(Number(myTotal)),
      killed,
      cooldown: weapon === "snowball" ? BOSS.snowballCooldownSec : 0,
    });
  } catch (e) {
    return handleError(e);
  }
}
