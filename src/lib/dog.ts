import "server-only";
import { DOG, dogTicker, pickDogTarget, type DogState } from "./constants";
import { pushTicker, redis, supabaseAdmin } from "./server";

export const STATE_KEY = "dog:state";

type RpcResult = { result: "NOT_FOUND" | "ALREADY_MELTED" | "SHIELD_BROKEN" | "HIT" | "MELTED"; hp?: number; shields?: number };

/**
 * เดินเครื่องอีเวนต์หมาไอเนส: เรียกทุกครั้งที่มีคนดึงข้อมูลหมู่บ้าน (ไม่มีตัวตั้งเวลาฝั่งเซิร์ฟเวอร์)
 * ปกติใช้คำสั่ง Redis แค่ 1 ครั้ง (อ่านสถานะ) · ล็อกด้วย SET NX กันหลายเครื่องทำซ้ำกัน
 */
export async function tickDog(pre?: DogState | null): Promise<DogState | null> {
  const r = redis();
  // อ่านมาแล้วใน MGET ของหน้าหมู่บ้าน → ไม่ต้องอ่านซ้ำ
  const st = pre === undefined ? await r.get<DogState>(STATE_KEY) : pre;
  const now = Date.now();

  // ถึงเวลาฉี่
  if (st?.phase === "run" && now >= st.strike_at) {
    if (!(await r.set(`dog:lock:${st.id}`, "1", { nx: true, ex: 120 }))) return st;
    const { data, error } = await supabaseAdmin().rpc("attack_snowman", {
      p_id: st.target_id,
      p_damage: DOG.damage,
      p_attacker_uuid: DOG.uuid,
      p_attacker_name: DOG.name,
    });
    const res = (error ? { result: "NOT_FOUND" } : data) as RpcResult;
    const result: DogState["result"] =
      res.result === "NOT_FOUND" || res.result === "ALREADY_MELTED" ? "MISSED" : res.result;
    const done: DogState = { ...st, phase: "done", result, hp: res.hp, shields: res.shields };
    await r.set(STATE_KEY, done);
    await pushTicker(dogTicker("done", st.target_owner, result));
    return done;
  }

  // ออกรอบใหม่
  if (!st || (st.phase === "done" && now >= st.next_at)) {
    if (!(await r.set("dog:lock:new", "1", { nx: true, ex: 30 }))) return st;
    const { data } = await supabaseAdmin().from("snowmen").select("id, owner_name, status");
    const target = pickDogTarget(data ?? [], st?.target_id);
    if (!target) {
      // ลานว่าง/ละลายหมด: เลื่อนไปรอบหน้า
      const idle: DogState = { ...(st ?? { id: "idle", target_id: "", target_owner: "", strike_at: 0 }), phase: "done", next_at: now + DOG.intervalMs };
      await r.set(STATE_KEY, idle);
      return idle;
    }
    const run: DogState = {
      id: crypto.randomUUID(),
      target_id: target.id,
      target_owner: target.owner_name,
      phase: "run",
      strike_at: now + DOG.runMs,
      next_at: now + DOG.runMs + DOG.intervalMs,
    };
    await r.set(STATE_KEY, run);
    await pushTicker(dogTicker("run", target.owner_name));
    return run;
  }

  return st;
}
