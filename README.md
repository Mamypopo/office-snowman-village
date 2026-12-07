# ☃️ SEMed Snow Fest (office-snowman-village)

เกมคริสต์มาสสำหรับพนักงาน: ปั้นตุ๊กตาหิมะ ส่งคำอธิษฐาน กดไลก์ และทำสงครามปาหิมะหน้าตึกบริษัท
รายละเอียดฟีเจอร์ทั้งหมดอยู่ใน [SPEC.md](SPEC.md)

**Stack:** Next.js 16 (App Router) · TypeScript · Tailwind CSS 4 · Framer Motion · Supabase · Upstash Redis — ใช้ free tier ทั้งหมด

## เริ่มใช้งาน (ประมาณ 10 นาที)

1. **Supabase** → สร้างโปรเจกต์ใหม่ → **SQL Editor** → วางเนื้อหา [schema.sql](schema.sql) ทั้งไฟล์แล้วกด Run
   (สร้างตาราง `snowmen`, bucket `snowmen` และฟังก์ชันโจมตี/ไลก์ — รันซ้ำได้)
2. **Upstash** → สร้าง Redis database → คัดลอก REST URL และ Token
3. คัดลอก `.env.example` เป็น `.env.local` แล้วใส่ค่าทั้ง 5 ตัว
4. รันในเครื่อง:
   ```bash
   npm install
   npm run dev
   ```
   เปิด http://localhost:3000
5. **Deploy บน Vercel:** import repo แล้วใส่ Environment Variables ทั้ง 5 ตัวเหมือนใน `.env.local`

## ลิงก์จากระบบ HIS

```
https://<โดเมน>/?name=เจ&dept=IT
```
ถ้ามี `name` และ `dept` ครบ ระบบจะสร้างตัวตนให้อัตโนมัติ ไม่ต้องกรอกเอง

## ใส่รูปตึกออฟฟิศ 3D

วางไฟล์ `public/office-day.png` และ `public/office-night.png` ระบบจะใช้รูปแทนฉาก SVG ให้เองทันที
(รูปควรเป็นแนวนอนกว้าง ให้ฐานตึกอยู่ขอบล่างของภาพ เพราะจะครอปจากด้านล่าง)

## กติกาเกม (ค่าตั้งใน `src/lib/constants.ts`)

| | |
|---|---|
| ตุ๊กตาต่อคน | 1 ตัว (บังคับด้วย unique index ที่ `owner_uuid`) |
| ปาบอลหิมะ | -20 HP · คูลดาวน์ 30 วินาที |
| ไดร์เป่าผม / ถังน้ำร้อน | -60 / -100 HP · ได้จากการคลิกซานต้า |
| โล่ (หมวกกันน็อก / โล่น้ำแข็ง) | กันการโจมตีครั้งแรก 100% แล้วโล่แตก |
| Top 3 ยอดไลก์ | Max HP 300 + เกราะแก้ว (หลุดอันดับกลับเป็น 100) |
| ไลก์ | ตัวเดิมได้ 1 ครั้ง/วัน (นับวันตามเวลาไทย) |
| ต้นคริสต์มาส | 10 ตัว = ไฟกระพริบ · 25 = ดาวทอง · 50 = ของขวัญ + รถไฟ |

## หมายเหตุด้านความปลอดภัย

- ตาราง `snowmen` เปิด RLS โดยไม่มี policy → อ่าน/เขียนได้เฉพาะผ่าน API Route ที่ใช้ service role key เท่านั้น
- API ไม่ส่ง `pin_code`, `owner_uuid` และ `last_attacker_uuid` ออกไปที่เบราว์เซอร์
- ใส่ PIN ผิดได้ 5 ครั้งต่อ 10 นาทีต่อตุ๊กตา
- อาวุธลับเก็บจำนวนไว้ใน Redis (`inventory:{uuid}`) ฝั่งเซิร์ฟเวอร์ ส่วน localStorage เก็บไว้แค่แสดงผล จึงปลอมอาวุธจากเบราว์เซอร์ไม่ได้
- ระบบไม่มีล็อกอิน: ใครได้ `player_uuid` ของคนอื่นไปก็สวมรอยได้ ซึ่งยอมรับได้สำหรับเกมสนุกในองค์กร

## Redis keys

| Key | ใช้ทำอะไร |
|---|---|
| `cooldown:attack:{uuid}` | คูลดาวน์ปาหิมะ (EX 30) |
| `like:{uuid}:{snowman_id}:{YYYY-MM-DD}` | กันไลก์ซ้ำในวันเดียว (EX 86400) |
| `village:ticker` | ข่าว 15 รายการล่าสุด (LPUSH + LTRIM) |
| `inventory:{uuid}` | จำนวนอาวุธลับที่ได้จากซานต้า (hash) |
| `santa:claim:{uuid}` | กันคลิกซานต้ารัวๆ (EX 60) |
| `pinfail:{snowman_id}` | นับครั้งที่ใส่ PIN ผิด (EX 600) |
