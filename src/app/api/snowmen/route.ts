import { NextRequest } from "next/server";
import { clean, handleError, isUuid, json, pushTicker, supabaseAdmin } from "@/lib/server";
import { pickPosition } from "@/lib/constants";

export const dynamic = "force-dynamic";

const MAX_IMAGE_BYTES = 1024 * 1024; // รูป 600x720 (2 เท่า) + รูปที่ผู้เล่นอัปแปะ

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
    const { data: existing, error: exErr } = await db.from("snowmen").select("id, pos_x, pos_y, owner_uuid, status");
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
