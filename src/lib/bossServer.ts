import "server-only";
import { BOSS, bossMaxHp, bossPool, bossRewards, bossSlotAt, bossTicker, type BossState } from "./boss";
import { DOG } from "./constants";
import { keys, pushFx, pushTicker, redis, supabaseAdmin, todayTH } from "./server";
import type { BossEvent } from "./types";

/** key ของบอสใน Redis (เลือด/ดาเมจ/ไก่/คอมโบ แยก key เพื่ออัปเดตแบบ atomic) */
export const BK = {
  state: "boss:state",
  hp: "boss:hp",
  dmg: "boss:dmg",
  top: "boss:top",
  recent: "boss:recent",
  combo: "boss:combo",
  chicken: "boss:chicken",
  champion: "boss:champion",
  reward: (id: string) => `boss:reward:${id}`,
};

/** key ที่หน้าหมู่บ้านอ่านทุกรอบ (รวมใน MGET เดียวกับสถานะหมา) */
export const BOSS_READ_KEYS = [BK.state, BK.hp, BK.top, BK.chicken, BK.combo, BK.champion] as const;

export type Champion = { name: string; snowman_id: string | null; day: string };
type Chicken = { by: string; until: number };
type RpcResult = { result: "NOT_FOUND" | "ALREADY_MELTED" | "SHIELD_BROKEN" | "HIT" | "MELTED"; hp?: number; owner_name?: string };

/** แยก member ของ boss:dmg ("uuid|ชื่อ") */
export const dmgMember = (uuid: string, name: string) => `${uuid}|${name}`;
const splitMember = (m: string) => {
  const i = m.indexOf("|");
  return { uuid: m.slice(0, i), name: m.slice(i + 1) };
};

/** แปลง zrange withScores (แบนเป็น [member, score, ...]) */
function pairs(flat: unknown[]): { member: string; score: number }[] {
  const out: { member: string; score: number }[] = [];
  for (let i = 0; i + 1 < flat.length; i += 2) out.push({ member: String(flat[i]), score: Number(flat[i + 1]) });
  return out;
}

/** อัปเดตตารางคนตีแรงสุด (เก็บเป็น JSON ให้หน้าหมู่บ้านอ่านใน MGET ได้) */
export async function refreshTop() {
  const r = redis();
  const flat = await r.zrange<unknown[]>(BK.dmg, 0, 4, { rev: true, withScores: true });
  const top = pairs(flat).map((p) => ({ name: splitMember(p.member).name, dmg: Math.round(p.score) }));
  await r.set(BK.top, top, { ex: 2 * 86400 });
}

/** บอสฉี่ใส่ตุ๊กตาสุ่ม n ตัว (ไม่ทะลุโล่) */
export async function bossPee(n: number) {
  const db = supabaseAdmin();
  const { data } = await db.from("snowmen").select("id, owner_name, status");
  const alive = (data ?? []).filter((s) => s.status === "ALIVE");
  const picks: { id: string; owner_name: string }[] = [];
  while (picks.length < n && alive.length) picks.push(alive.splice(Math.floor(Math.random() * alive.length), 1)[0]);
  const hit: string[] = [];
  for (const p of picks) {
    const { data: res, error } = await db.rpc("attack_snowman", {
      p_id: p.id,
      p_damage: BOSS.peeDamage,
      p_attacker_uuid: DOG.uuid,
      p_attacker_name: BOSS.name,
    });
    const rr = (error ? { result: "NOT_FOUND" } : res) as RpcResult;
    if (rr.result === "NOT_FOUND" || rr.result === "ALREADY_MELTED") continue;
    hit.push(p.owner_name);
    await pushFx({ by: BOSS.name, from: "boss", to: p.id, w: "pee", r: rr.result, d: BOSS.peeDamage });
  }
  return hit;
}

/** จบรอบบอส: ชนะ (แจกของ) หรือหนี (ฉี่ใส่ 5 ตัว) · ล็อกกันทำซ้ำ */
export async function finishBoss(st: BossState, outcome: "won" | "fled", lastHit?: { uuid: string; name: string }) {
  const r = redis();
  if (!(await r.set(`boss:end:${st.id}`, "1", { nx: true, ex: 3600 }))) return null;
  const now = Date.now();
  if (outcome === "fled") {
    const victims = await bossPee(BOSS.flee.victims);
    const done: BossState = { ...st, phase: "fled", ended_at: now };
    await r.set(BK.state, done);
    await pushTicker(bossTicker("fled", victims.join(", ") || "ใครก็ไม่รู้"));
    return done;
  }

  // ชนะ: แจกของตามดาเมจ
  const flat = await r.zrange<unknown[]>(BK.dmg, 0, -1, { rev: true, withScores: true });
  const players = pairs(flat).map((p) => {
    const { uuid, name } = splitMember(p.member);
    return { key: uuid, name, dmg: Math.round(p.score) };
  });
  const { rewards, champion } = bossRewards(players, lastHit?.uuid ?? null, st.pool ?? bossPool(Math.round(st.max_hp / BOSS.hpPerSnowman)), st.max_hp);
  const p = r.pipeline();
  const store: Record<string, string> = {};
  for (const [uuid, rw] of rewards) {
    const counts: Record<string, number> = {};
    for (const it of rw.items) counts[it] = (counts[it] ?? 0) + 1;
    for (const [it, c] of Object.entries(counts)) p.hincrby(keys.inventory(uuid), it, c);
    store[uuid] = JSON.stringify(rw);
  }
  if (Object.keys(store).length) {
    p.hset(BK.reward(st.id), store);
    p.expire(BK.reward(st.id), 3 * 86400);
  }
  if (Object.keys(store).length) await p.exec();

  let champ: BossState["champion"] = null;
  if (champion) {
    const { data } = await supabaseAdmin().from("snowmen").select("id").eq("owner_uuid", champion.key).maybeSingle();
    champ = { name: champion.name, snowman_id: (data?.id as string | undefined) ?? null, dmg: champion.dmg };
    await r.set(BK.champion, { name: champ.name, snowman_id: champ.snowman_id, day: todayTH() } satisfies Champion, { ex: 86400 });
  }
  const done: BossState = { ...st, phase: "won", ended_at: now, champion: champ, last_hit: lastHit?.name ?? null };
  await r.set(BK.state, done);
  await pushTicker(bossTicker("won", lastHit?.name ?? "?", champ ? `${champ.name} (${champ.dmg.toLocaleString()} ดาเมจ)` : "-"));
  return done;
}

/**
 * เดินเครื่องบอส (เรียกจาก GET /api/village พร้อมสถานะที่อ่านมาแล้วใน MGET)
 * ปกติไม่ใช้คำสั่ง Redis เพิ่มเลย · ถึงเวลาเกิด/หนีถึงจะทำงาน (มีล็อกกันซ้ำ)
 */
export async function tickBoss(st: BossState | null): Promise<BossState | null> {
  const now = Date.now();
  if (st?.phase === "active" && now >= st.ends_at) return (await finishBoss(st, "fled")) ?? st;

  const slot = bossSlotAt(now);
  if (!slot || st?.id === slot.id || st?.phase === "active") return st;

  const r = redis();
  if (!(await r.set(`boss:lock:${slot.id}`, "1", { nx: true, ex: 60 }))) return st;
  const { data } = await supabaseAdmin().from("snowmen").select("status");
  const alive = (data ?? []).filter((s) => s.status === "ALIVE").length;
  const max = bossMaxHp(alive);
  const next: BossState = { id: slot.id, phase: "active", max_hp: max, pool: bossPool(alive), started_at: now, ends_at: slot.end };
  await r.del(BK.dmg, BK.top, BK.recent, BK.combo, BK.chicken);
  await r.set(BK.hp, max);
  await r.set(BK.state, next);
  await pushTicker(bossTicker("spawn", max.toLocaleString()));
  return next;
}

/** แปลงเป็นข้อมูลที่ส่งให้หน้าเว็บ · บอสจบไปนานแล้ว (เกิน 10 นาที) ไม่ต้องส่ง */
export function bossEvent(
  st: BossState | null,
  hp: unknown,
  top: unknown,
  chicken: unknown,
  combo: unknown,
): BossEvent | null {
  if (!st) return null;
  if (st.phase !== "active" && Date.now() - (st.ended_at ?? 0) > 10 * 60_000) return null;
  const ck = chicken as Chicken | null;
  return {
    id: st.id,
    phase: st.phase,
    hp: st.phase === "won" ? 0 : Math.max(0, Number(hp ?? st.max_hp)),
    max_hp: st.max_hp,
    started_at: st.started_at,
    ends_at: st.ends_at,
    ended_at: st.ended_at,
    chicken: ck && ck.until > Date.now() ? ck : null,
    combo: Number(combo ?? 0) || 0,
    raged: !!st.raged,
    top: Array.isArray(top) ? (top as BossEvent["top"]) : [],
    champion: st.champion ?? null,
    last_hit: st.last_hit ?? null,
  };
}
