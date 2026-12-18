import { NextRequest } from "next/server";
import { getInventory, handleError, isUuid, json, redis, SNOWMAN_COLUMNS, supabaseAdmin, TICKER_KEY } from "@/lib/server";
import { EMPTY_INVENTORY } from "@/lib/constants";
import type { DogEvent, PublicSnowman, VillageResponse } from "@/lib/types";
import { tickDog } from "@/lib/dog";

export const dynamic = "force-dynamic";

type Row = Omit<PublicSnowman, "is_mine" | "revenge_target_id"> & {
  owner_uuid: string;
  last_attacker_uuid: string | null;
};

export async function GET(req: NextRequest) {
  try {
    const player = req.nextUrl.searchParams.get("player");
    // หมาไอเนสต้องเดินก่อน ผลการฉี่จะได้อยู่ในข้อมูลรอบนี้เลย (พังก็ไม่ให้หน้าหลักพัง)
    const dog = await tickDog().catch(() => null);
    const [{ data, error }, ticker, inventory] = await Promise.all([
      supabaseAdmin().from("snowmen").select(SNOWMAN_COLUMNS).order("created_at", { ascending: true }),
      redis().lrange<string>(TICKER_KEY, 0, 14),
      isUuid(player) ? getInventory(player) : Promise.resolve({ ...EMPTY_INVENTORY }),
    ]);
    if (error) throw error;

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
    const body: VillageResponse = { snowmen, ticker: ticker ?? [], inventory, dog: dogEvent, server_now: Date.now() };
    return json(body);
  } catch (e) {
    return handleError(e);
  }
}
