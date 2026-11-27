import { NextRequest } from "next/server";
import { clean, handleError, isUuid, json, pushTicker, supabaseAdmin } from "@/lib/server";
import { TREE_ZONE } from "@/lib/constants";

export const dynamic = "force-dynamic";

const MAX_IMAGE_BYTES = 400 * 1024;

/** สุ่มพิกัด 8–92% ไม่ให้ทับตัวเดิมและไม่ทับโซนต้นคริสต์มาส */
function pickPosition(taken: { pos_x: number; pos_y: number }[]) {
  const inTree = (x: number, y: number) =>
    x > TREE_ZONE.x1 && x < TREE_ZONE.x2 && y > TREE_ZONE.y1 && y < TREE_ZONE.y2;
  // เริ่มเว้นระยะกว้าง แล้วค่อยๆ ลดลงถ้าลานเริ่มแน่น
  for (const spread of [1, 0.8, 0.6, 0.45, 0.3]) {
    const gapX = 5.4 * spread;
    const gapY = 20 * spread;
    for (let i = 0; i < 250; i++) {
      const x = 8 + Math.random() * 84;
      const y = 8 + Math.random() * 84;
      if (inTree(x, y)) continue;
      const clash = taken.some((t) => Math.abs(t.pos_x - x) < gapX && Math.abs(t.pos_y - y) < gapY);
      if (!clash) return { pos_x: +x.toFixed(2), pos_y: +y.toFixed(2) };
    }
  }
  return { pos_x: +(8 + Math.random() * 84).toFixed(2), pos_y: +(80 + Math.random() * 12).toFixed(2) };
}

export async function POST(req: NextRequest) {
  try {
    const form = await req.formData();
    const image = form.get("image");
    const owner_uuid = clean(form.get("owner_uuid"), 36);
    const owner_name = clean(form.get("owner_name"), 40);
    const department = clean(form.get("department"), 40);
    const snowman_name = clean(form.get("snowman_name"), 40);
    const wish_message = clean(form.get("wish_message"), 280);
    const pin_code = clean(form.get("pin_code"), 4);
    const has_shield = form.get("has_shield") === "true";

    if (!isUuid(owner_uuid)) return json({ error: "ไม่พบรหัสผู้เล่น" }, 400);
    if (!owner_name || !department || !snowman_name || !wish_message)
      return json({ error: "กรอกข้อมูลให้ครบก่อนนะ" }, 400);
    if (!/^\d{4}$/.test(pin_code)) return json({ error: "PIN ต้องเป็นตัวเลข 4 หลัก" }, 400);
    if (!(image instanceof File) || image.size === 0) return json({ error: "ไม่พบรูปตุ๊กตา" }, 400);
    if (image.size > MAX_IMAGE_BYTES) return json({ error: "ไฟล์รูปใหญ่เกินไป" }, 400);
    const isWebp = image.type === "image/webp";
    if (!isWebp && image.type !== "image/png") return json({ error: "รองรับเฉพาะรูป webp/png" }, 400);

    const db = supabaseAdmin();
    const { data: existing, error: exErr } = await db.from("snowmen").select("id, pos_x, pos_y, owner_uuid");
    if (exErr) throw exErr;
    if (existing?.some((s) => s.owner_uuid === owner_uuid))
      return json({ error: "คุณมีตุ๊กตาหิมะในหมู่บ้านแล้ว (1 คน 1 ตัว)" }, 409);

    const id = crypto.randomUUID();
    const path = `${id}.${isWebp ? "webp" : "png"}`;
    const { error: upErr } = await db.storage
      .from("snowmen")
      .upload(path, image, { contentType: image.type, upsert: false, cacheControl: "31536000" });
    if (upErr) throw upErr;
    const image_url = db.storage.from("snowmen").getPublicUrl(path).data.publicUrl;

    const pos = pickPosition(existing ?? []);
    const { error } = await db.from("snowmen").insert({
      id, owner_uuid, owner_name, department, snowman_name, wish_message, pin_code,
      image_url, ...pos, has_shield,
    });
    if (error) {
      await db.storage.from("snowmen").remove([path]);
      if (error.code === "23505") return json({ error: "คุณมีตุ๊กตาหิมะในหมู่บ้านแล้ว (1 คน 1 ตัว)" }, 409);
      throw error;
    }

    await pushTicker(
      `☃️ ${owner_name} (${department}) ปั้น "${snowman_name}" มายืนหน้าตึกแล้ว!${has_shield ? " 🛡️ พร้อมโล่" : ""}`,
    );
    return json({ id });
  } catch (e) {
    return handleError(e);
  }
}
