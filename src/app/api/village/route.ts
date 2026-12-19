import { NextRequest } from "next/server";
import { getInventory, handleError, isUuid, json, redis, SNOWMAN_COLUMNS, splitTicker, supabaseAdmin, TICKER_KEY, TICKER_LEN, todayTH } from "@/lib/server";
import { EMPTY_INVENTORY, type DogState } from "@/lib/constants";
import type { DogEvent, PublicSnowman, VillageResponse } from "@/lib/types";
import { STATE_KEY as DOG_KEY, tickDog } from "@/lib/dog";
import { BOSS_READ_KEYS, bossEvent, tickBoss, type Champion } from "@/lib/bossServer";
import type { BossState } from "@/lib/boss";

export const dynamic = "force-dynamic";

type Row = Omit<PublicSnowman, "is_mine" | "revenge_target_id"> & {
  owner_uuid: string;
  last_attacker_uuid: string | null;
};

/**
 * ข้อมูลส่วนกลาง (หมา/บอส/แถบข่าว) เหมือนกันทุกคน → จำไว้ในเครื่องเซิร์ฟเวอร์ 3 วินาที
 * หลายคนที่ poll ใกล้ๆ กันใช้ผลอ่านครั้งเดียวกัน ประหยัดโควต้าคำสั่ง Redis
 */
const SHARED_TTL_MS = 3000;
let shared: { at: number; world: unknown[] | null; ticker: unknown[] } | null = null;

async function readShared() {
  if (shared && Date.now() - shared.at < SHARED_TTL_MS) return shared;
  const r = redis();
  const [world, ticker] = await Promise.all([
    // สถานะหมา + บอส อ่านรวดเดียวใน MGET (คำสั่ง Redis เดียว)
    r.mget<unknown[]>(DOG_KEY, ...BOSS_READ_KEYS).catch(() => null),
    r.lrange<unknown>(TICKER_KEY, 0, TICKER_LEN - 1),
  ]);
  shared = { at: Date.now(), world, ticker: ticker ?? [] };
  return shared;
}

export async function GET(req: NextRequest) {
  try {
    const player = req.nextUrl.searchParams.get("player");
    // inv=0: เครื่องลูกขอไม่เอากระเป๋า (poll ปกติดึงกระเป๋าแค่ทุก 30 วิ)
    const withInv = req.nextUrl.searchParams.get("inv") !== "0";
    const { world, ticker: rawTicker } = await readShared();
    const [dogPre, bossPre, bossHp, bossTop, bossChicken, bossCombo, champ] = world ?? [];
    // หมาไอเนส/บอสต้องเดินก่อน ผลจะได้อยู่ในข้อมูลรอบนี้เลย (พังก็ไม่ให้หน้าหลักพัง)
    const dog = await tickDog(world ? ((dogPre as DogState) ?? null) : undefined).catch(() => null);
    const boss = world ? await tickBoss((bossPre as BossState) ?? null).catch(() => (bossPre as BossState) ?? null) : null;
    // หมา/บอสเพิ่งเปลี่ยนสถานะในรอบนี้ → ทิ้งของที่จำไว้ ให้รอบหน้าอ่านใหม่
    if (dog !== (dogPre ?? null) || boss !== (bossPre ?? null)) shared = null;
    const [{ data, error }, inventory] = await Promise.all([
      supabaseAdmin().from("snowmen").select(SNOWMAN_COLUMNS).order("created_at", { ascending: true }),
      withInv && isUuid(player) ? getInventory(player) : Promise.resolve({ ...EMPTY_INVENTORY }),
    ]);
    if (error) throw error;
    const { ticker, fx } = splitTicker(rawTicker);

    const rows = (data ?? []) as unknown as Row[];
    const byOwner = new Map(rows.map((r) => [r.owner_uuid, r.id]));
    const snowmen: PublicSnowman[] = rows.map(({ owner_uuid, last_attacker_uuid, ...rest }) => ({
      ...rest,
      // แถวที่โค้ดเก่าเขียนแค่ has_shield ให้นับเป็นโล่ 1 ชั้น
      shields: Math.max(rest.shields ?? 0, rest.has_shield ? 1 : 0),
      is_mine: !!player && owner_uuid === player,
      revenge_target_id: last_attacker_uuid ? (byOwner.get(last_attacker_uuid) ?? null) : null,
    }));

    const dogEvent: DogEvent | null =
      dog && dog.target_id
        ? { id: dog.id, target_id: dog.target_id, target_owner: dog.target_owner, phase: dog.phase, strike_at: dog.strike_at, result: dog.result, hp: dog.hp, shields: dog.shields }
        : null;
    // บอสเพิ่งเกิดในรอบนี้: ค่าเลือด/ตารางที่อ่านมายังเป็นของรอบก่อน
    const fresh = boss && bossPre && (bossPre as BossState).id === boss.id;
    const c = champ as Champion | null;
    const body: VillageResponse = {
      snowmen,
      ticker,
      inventory,
      dog: dogEvent,
      server_now: Date.now(),
      fx,
      boss: bossEvent(boss, fresh ? bossHp : boss?.max_hp, fresh ? bossTop : [], fresh ? bossChicken : null, fresh ? bossCombo : 0),
      champion: c && c.day === todayTH() ? { snowman_id: c.snowman_id, name: c.name } : null,
    };
    return json(body);
  } catch (e) {
    return handleError(e);
  }
}
