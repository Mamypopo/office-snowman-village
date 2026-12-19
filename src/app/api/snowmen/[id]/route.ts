import { NextRequest } from "next/server";
import { clean, handleError, isUuid, json, keys, pushTicker, redis, supabaseAdmin } from "@/lib/server";
import { layersPathOf, MAX_LAYERS_BYTES, parseLayers } from "@/lib/layers";

export const dynamic = "force-dynamic";

const MAX_IMAGE_BYTES = 1024 * 1024; // รูป 600x720 (2 เท่า) + รูปที่ผู้เล่นอัปแปะ
const EDIT_COOLDOWN_SEC = 20;

/**
 * แก้ไขตุ๊กตาของตัวเอง: ชื่อตุ๊กตา / คำอธิษฐาน / รูป (ไม่บังคับส่งรูป) / เปลี่ยน PIN (new_pin ไม่บังคับ)
 * ยืนยันตัวด้วย owner_uuid หรือ PIN — HP, ไลก์, ตำแหน่ง และโล่ ไม่เปลี่ยน
 * (โล่ได้เฉพาะตอนปั้นครั้งแรก กันการแก้รูปแปะหมวกกันน็อกเพื่อเอาโล่ฟรีซ้ำๆ)
 */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    if (!isUuid(id)) return json({ error: "ข้อมูลไม่ถูกต้อง" }, 400);
    const form = await req.formData();
    const player_uuid = clean(form.get("player_uuid"), 36);
    const pin_code = clean(form.get("pin_code"), 4);
    const snowman_name = clean(form.get("snowman_name"), 40);
    const wish_message = clean(form.get("wish_message"), 280);
    const new_pin = clean(form.get("new_pin"), 8);
    if (new_pin && !/^\d{4}$/.test(new_pin)) return json({ error: "PIN ใหม่ต้องเป็นตัวเลข 4 หลัก" }, 400);
    const image = form.get("image");
    const layersFile = form.get("layers");
    if (!snowman_name || !wish_message) return json({ error: "กรอกชื่อตุ๊กตาและคำอธิษฐานให้ครบนะ" }, 400);

    const db = supabaseAdmin();
    const { data: s } = await db
      .from("snowmen")
      .select("owner_uuid, owner_name, pin_code, image_url, snowman_name")
      .eq("id", id)
      .maybeSingle();
    if (!s) return json({ error: "ไม่พบตุ๊กตาตัวนี้" }, 404);

    const r = redis();
    if (s.owner_uuid !== player_uuid) {
      if (!/^\d{4}$/.test(pin_code)) return json({ error: "แก้ไขได้เฉพาะเจ้าของ (หรือใส่ PIN ให้ถูกต้อง)" }, 403);
      const failKey = keys.pinFail(id);
      if (Number((await r.get(failKey)) ?? 0) >= 5) return json({ error: "ใส่ PIN ผิดหลายครั้งเกินไป รอ 10 นาทีนะ" }, 429);
      if (pin_code !== s.pin_code) {
        await r.incr(failKey);
        await r.expire(failKey, 600);
        return json({ error: "PIN ไม่ถูกต้อง" }, 403);
      }
      await r.del(failKey);
    }

    if (!(await r.set(keys.editCooldown(id), "1", { nx: true, ex: EDIT_COOLDOWN_SEC })))
      return json({ error: "เพิ่งแก้ไขไปเมื่อกี้ รอสักครู่แล้วลองใหม่นะ" }, 429);

    const patch: Record<string, unknown> = { snowman_name, wish_message, updated_at: new Date().toISOString() };
    if (new_pin) patch.pin_code = new_pin;
    let newPath: string | null = null;
    if (image instanceof File && image.size > 0) {
      if (image.size > MAX_IMAGE_BYTES) return json({ error: "ไฟล์รูปใหญ่เกินไป" }, 400);
      const isWebp = image.type === "image/webp";
      if (!isWebp && image.type !== "image/png") return json({ error: "รองรับเฉพาะรูป webp/png" }, 400);
      // ใช้ชื่อไฟล์ใหม่ทุกครั้ง (ไฟล์เดิมตั้ง cache ไว้ 1 ปี ถ้าทับชื่อเดิมคนอื่นจะยังเห็นรูปเก่า)
      newPath = `${id}-${Date.now()}.${isWebp ? "webp" : "png"}`;
      const { error: upErr } = await db.storage
        .from("snowmen")
        .upload(newPath, image, { contentType: image.type, upsert: false, cacheControl: "31536000" });
      if (upErr) throw upErr;
      patch.image_url = db.storage.from("snowmen").getPublicUrl(newPath).data.publicUrl;
      if (layersFile instanceof File && layersFile.size > 0 && layersFile.size <= MAX_LAYERS_BYTES) {
        const t = await layersFile.text();
        if (parseLayers(t))
          await db.storage
            .from("snowmen")
            .upload(layersPathOf(newPath), new Blob([t], { type: "application/json" }), { contentType: "application/json", upsert: false, cacheControl: "31536000" })
            .catch(() => undefined);
      }
    }

    const { error } = await db.from("snowmen").update(patch).eq("id", id);
    if (error) {
      if (newPath) await db.storage.from("snowmen").remove([newPath, layersPathOf(newPath)]);
      throw error;
    }
    // ลบรูปเก่าทิ้ง (ไม่สำเร็จก็ไม่เป็นไร)
    if (newPath) {
      const old = String(s.image_url).split("/snowmen/").pop();
      if (old) {
        const oldPath = decodeURIComponent(old.split("?")[0]);
        await db.storage.from("snowmen").remove([oldPath, layersPathOf(oldPath)]).catch(() => undefined);
      }
    }

    await pushTicker(`✏️ ${s.owner_name} ปรับโฉม "${snowman_name}" ใหม่ ไปส่องกันเร็ว!`);
    return json({ ok: true, image_url: patch.image_url ?? s.image_url });
  } catch (e) {
    return handleError(e);
  }
}
