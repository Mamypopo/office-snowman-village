# SPEC.md: SEMed Snow Fest (office-snowman-village)

## 1. Tech Stack (100% Free Tier Architecture)

- **Framework:** Next.js 14+ (App Router), TypeScript, Tailwind CSS, Lucide Icons, Framer Motion (Deploy บน Vercel)
- **Database & File Storage:** Supabase (PostgreSQL ผ่าน `@supabase/supabase-js` HTTP Client เพื่อเลี่ยงปัญหา Connection Pool เต็มบน Vercel + Supabase Storage Bucket `snowmen` สำหรับเก็บรูปตุ๊กตา `.webp`)
- **Cache, Cooldown & Live Feed:** Upstash Redis (`@upstash/redis`) สำหรับจัดการ Cooldown ปาหิมะ, จำกัดโควตากดไลก์รายวัน และเก็บ Live Feed ของซานต้า
- **Identity / Auth:** ไม่ต้องล็อกอิน ใช้ localStorage เก็บ `player_uuid` (UUID), ชื่อเล่น, แผนก และ `pin_code` 4 หลัก (สำหรับกู้ชีพตุ๊กตาข้ามเครื่อง) + รองรับรับค่าจาก URL Query Params เช่น `?name=เจ&dept=IT` เมื่อกดปุ่มลิงก์มาจากระบบ HIS

## 2. ฉากหลัก & Visual Theme (3D Office + Interactive Yard)

### ฉากหลังตึกบริษัท 3D คลุมหิมะ
- แสดงฉากตึกบริษัทสไตล์ 3D Isometric คลุมหิมะ รองรับไฟล์ภาพเรนเดอร์ `/public/office-day.png` และ `/public/office-night.png` (มีฉากตึกออฟฟิศ SVG/CSS 3D Isometric สวยๆ เป็น Default/Fallback ให้ใช้งานได้ทันที)
- **ปุ่มสลับ Day / Night Mode:** กลางวันเห็นตึกคลีนๆ ท่ามกลางหิมะตก ส่วนกลางคืนตัวตึกเปิดไฟหน้าต่างและสายไฟประดับคริสต์มาสสว่างวิบวับ

### โซนต้นคริสต์มาสยักษ์ (ศูนย์กลางลานหน้าตึก)
- **Community Tree Leveling:** ต้นคริสต์มาสอัปเกรดรูปลักษณ์อัตโนมัติตามจำนวนตุ๊กตาทั้งหมดในระบบ (`COUNT(*)`) เช่น ครบ 5 ตัวมีไฟกระพริบติด, ครบ 15 ตัวมีดาวสีทองสว่างบนยอด, ครบ 25 ตัวมีกองของขวัญและรถไฟของเล่นวิ่งรอบโคนต้น
- **Top 3 Podium:** ดึงตุ๊กตาที่ได้ยอดไลก์สูงสุด 3 อันดับแรก มายืนโชว์ตัวใต้ต้นคริสต์มาสพร้อมป้ายมงกุฎอันดับ 1–2–3 (เป็นเกียรติยศอย่างเดียว ไม่ได้เลือดหรือเกราะเพิ่ม เพื่อไม่ให้ใช้วนฮีลฟรี)

### ลานหิมะหน้าตึก (Interactive Courtyard)
- ตุ๊กตาหิมะของพนักงานทุกคนยืนกระจายตามพิกัด (`pos_x`, `pos_y`) แบบไม่ทับซ้อนกัน คลิกที่ตัวไหนก็ได้เพื่อดูการ์ดคำอธิษฐาน, กดไลก์ หรือเปิดฉากปาหิมะใส่

## 3. ระบบปั้นตุ๊กตาหิมะ: Hybrid Snow Sculpting Studio (`<SnowmanStudio/>`)

หน้าสร้างตุ๊กตาใช้ HTML5 Canvas ขนาด 300x360 px พื้นหลังโปร่งใส รวมการปั้นเองและแปะชิ้นส่วนสำเร็จรูปไว้ในที่เดียว:

- **เครื่องมือพอกหิมะ (3D-Feel Snow Brush):** ลากเมาส์/นิ้วปั้นทรงตุ๊กตาได้อิสระ ปรับขนาดหัวแปรงได้ โดยระบบจะ Render ฝีแปรงเป็น วงกลมซ้อนเงา (เงาสีฟ้าอ่อนด้านล่าง + สีขาวสว่างด้านบน) อัตโนมัติเพื่อให้ก้อนหิมะดูนูนมีมิติ มี ยางลบแกะสลัก สำหรับตัดแต่งทรง และปุ่ม "วางโครงหิมะสำเร็จรูป (2 ก้อน / 3 ก้อน)" สำหรับคนเริ่มต้น
- **เครื่องมือเพ้นท์สี (Charcoal & Paint Brush):** พู่กันสีดำ (ถ่าน), สีส้ม (แครอท), สีแดง, สีน้ำตาล, สีฟ้า ปรับขนาดเส้นได้ พร้อมปุ่ม Undo / Clear สำหรับวาดหน้าตาหรือลวดลายเอง
- **เครื่องมือแปะชิ้นส่วนสำเร็จรูป (Drag, Resize & Rotate Stickers):** ถาดไอเทม SVG สำเร็จรูป: หมวกซานต้า, หมวกไหมพรม, เขากวางเรนเดียร์, จมูกแครอท, แว่นกันแดด, ตาการ์ตูน, ผ้าพันคอ, เนกไท, แก้วกาแฟ, คีย์บอร์ด, กล่องของขวัญ, หมวกกันน็อก, และ โล่น้ำแข็ง คลิกเลือกแล้วสามารถ ลากย้ายตำแหน่ง (Drag), ย่อ-ขยาย (Scale), และหมุนองศา (Rotate) บนตัวตุ๊กตาที่ปั้นเองได้อิสระ
- **ปุ่ม "ให้ซานต้าเสกให้":** สุ่มวางโครงหิมะพร้อมแปะสติกเกอร์เซตสุดปั่นให้ทันทีในคลิกเดียว
- **Auto-Shield Detection:** หากใน Canvas มีการแปะ "หมวกกันน็อก" หรือ "โล่น้ำแข็ง" ระบบจะตั้งค่า `has_shield = true` ตอนบันทึกให้อัตโนมัติ
- **การบันทึกไฟล์:** Export Canvas เป็นไฟล์ `.webp` (ขนาดเบา ~15–25 KB) ส่งผ่าน API Route ไปอัปโหลดลง Supabase Storage (`snowmen` bucket) และบันทึก `image_url` ลงฐานข้อมูล

## 4. ระบบการเล่น, สงครามปาหิมะ & อีเวนต์ซานต้า

### A. กดไลก์ & ตารางจัดอันดับ 3 หมวด
- พนักงานกดไลก์ให้ตุ๊กตาเพื่อนได้ (จำกัด 1 คน กดไลก์ตัวเดิมได้ 1 ครั้งต่อวันผ่าน Redis)
- Leaderboard 3 หมวด:
  - **ขวัญใจมหาชน:** ยอดไลก์สูงสุด
  - **จอมทำลายล้าง:** ถล่มตุ๊กตาเพื่อนพังเยอะที่สุด
  - **กระสอบทรายประจำออฟฟิศ:** โดนถล่มละลายบ่อยที่สุด

### B. ระบบทำลายล้าง & เอาคืน (Attack, Melt & Revenge)
- **ค่าพลังชีวิต (HP):** ตุ๊กตาทุกตัว 100 HP (รวม Top 3) (ถ้ามี `has_shield = true` จะบล็อกการโจมตีครั้งแรกได้ 100% แล้วโล่แตก)
- **สภาพความเสียหายตาม HP** (เปลี่ยน Visual บนลานด้วย CSS Transform + Overlay):
  - 51–100 HP: ปกติ (แอนิเมชันดุ๊กดิ๊กเบาๆ)
  - 1–50 HP: ร่อแร่ (บีบภาพให้เอียงและหดตัวลงด้วย `skewX` / `scaleY` + ซ้อนเอฟเฟกต์หยดน้ำละลาย)
  - 0 HP (MELTED): บีบภาพให้แบนติดพื้น (`scaleY(0.15)`) วางซ้อนบน แอ่งน้ำแข็งละลาย พร้อมปักป้ายประจานเขียนว่า "ถล่มยับโดย: [ชื่อคนทำลาย]"
- **การโจมตี & กู้ชีพเอาคืน:**
  - **ปาบอลหิมะ (พื้นฐาน):** ลด 20 HP มีแอนิเมชันลูกบอลหิมะพุ่งข้ามจอไปกระแทกเป้าหมาย (ติด Cooldown 30 วินาที/ครั้ง ผ่าน Upstash Redis)
  - **กู้ชีพ & บุกเอาคืน (1-Click Revive & Revenge):** เจ้าของคลิกที่ซากตุ๊กตาตัวเอง → เล่นมินิเกม "ซ้อนก้อนหิมะ" (แตะปล่อยก้อนที่แกว่งให้ซ้อนตรงกัน 3 ก้อน; เซิร์ฟเวอร์บังคับเวลาเล่นขั้นต่ำ 8 วินาที) เพื่อคืนชีพด้วยรูปเดิม + กดปุ่ม "เอาคืน!" เพื่อเลื่อนกล้องไปล็อกเป้าตุ๊กตาของคนทำลาย

### C. อีเวนต์ซานตาคลอส (Santa Flyby & Live Ticker)
- **Santa Flyby:** ทุกๆ 90 วินาที (หรือเมื่อมีคนสร้างตุ๊กตาใหม่) ซานต้าขี่เลื่อนจะบินผ่านยอดตึกบริษัท ใครคลิกโดนซานต้าทันจะสุ่มได้ อาวุธ/ไอเทมลับ 1 ชิ้น (เก็บใน localStorage ใช้ได้ 1 ครั้ง):
  - **ไดร์เป่าผม (Hairdryer):** เป่าลด 60 HP
  - **ถังน้ำร้อน (Hot Water):** ละลาย 100 HP ในทีเดียว (One-Hit KO)
  - **โล่น้ำแข็งสำรอง (Extra Shield):** เติมเกราะให้ตุ๊กตาตัวเอง
  - **ถุงมือปั้นหิมะ (Mitten):** เติม +40 HP ให้ตุ๊กตาตัวไหนก็ได้ ของตัวเองหรือช่วยเพื่อน (ใช้ได้เฉพาะตอนยังไม่ละลาย)
  - **คบเพลิง (Fire):** เผาโล่ทิ้งทุกชั้น แล้ว -40 HP · ส่ง `p_pierce = true` ให้ `attack_snowman`
  - **โล่ซ้อนชั้น:** คอลัมน์ `shields` (0-3) โดนโจมตี 1 ครั้งแตก 1 ชั้น (คบเพลิงเผาทิ้งหมด) (`has_shield` เก็บไว้ = shields > 0)
  - **จรวดหิมะถล่มลาน (Rocket):** เล็งจุดบนลาน ทุกตัวในวงระเบิด (วงรี) โดน -70 HP ที่กลางวง ลดลงเหลือ -35 ที่ขอบ สูงสุด 6 ตัว · โล่กันได้ · ไม่โดนตัวเอง · ตัวบนแท่น Top 3 โดนได้ถ้าวงระเบิดครอบแท่น
  - **🐕 หมาไอเนส (อีเวนต์สุ่ม):** ทุก 10 นาที สุ่มตุ๊กตาที่ยังยืนอยู่ 1 ตัว (ไม่ซ้ำเป้าเดิม) แถบข่าวเตือน → หมาวิ่ง 8 วินาที → ฉี่ ดาเมจ 100 ไม่ทะลุโล่ (`attack_snowman` ด้วย attacker `dog`) · ฉาก 3D ใช้หมาดำในฉากวิ่งไปยกขาฉี่เอง (`DOG_RUN_EVENT` ส่งพิกัดบนจอไปให้ `Dog` ใน `three/critters.tsx`) ฉาก 2D ใช้อีโมจิ 🐕 แทน · ไม่มีตัวตั้งเวลาฝั่งเซิร์ฟเวอร์ ใช้ `GET /api/village` ของคนที่เปิดเว็บเป็นตัวเดินเครื่อง (`src/lib/dog.ts`)
  - **🐕‍🦺 บอสไอเนสร่างยักษ์:** กติกาอยู่ใน `src/lib/boss.ts` (ใช้ร่วมกันทั้งเซิร์ฟเวอร์/โหมดตัวอย่าง/หน้าเว็บ) · เดินเครื่องใน `src/lib/bossServer.ts` จาก `GET /api/village` เหมือนหมา · ตีที่ `POST /api/boss/attack` (เลือดลดด้วย `DECRBY` คนที่ทำเลือดข้าม 0 = ตีตัวสุดท้าย แจกของทันที) · หน้าเว็บถามของที่ได้จาก `GET /api/boss/reward` ครั้งเดียวต่อรอบ · หมาดำในฉาก 3D ขยายเป็นร่างยักษ์ หันก้นตอนก้นโผล่ ก้มกินตอนล่อไก่ (`DOG_BOSS_EVENT`)
  - **👀 การโจมตีสด:** ทุกการโจมตี (ปา / จรวด / ตีบอส / บอสฉี่) บันทึก `FxEvent` ลง `village:ticker` (ขึ้นต้น `\u0001fx`) `GET /api/village` แยกเป็น `ticker` กับ `fx` ให้หน้าเว็บเล่นแอนิเมชันตาม ไม่เพิ่มคำสั่ง Redis ตอน poll
  - **กติกาการโจมตี:** ต้องมีตุ๊กตาของตัวเองที่ยังยืนอยู่ถึงจะโจมตีได้ (กันปาฝ่ายเดียวโดยไม่มีอะไรให้โดนเอาคืน)
  - **ย้ายที่ยืน:** เจ้าของเลือกจุดใหม่บนลานได้ทุก 10 นาที (ต้องอยู่ในลาน นอกแถบกลาง และไม่ทับตัวอื่น)
  - อัตราสุ่ม (น้ำหนัก): ไดร์ 35 / ถุงมือ 25 / โล่ 25 / ถังน้ำร้อน 15 / คบเพลิง 12 / จรวด 8 · รับได้ไม่จำกัด ไม่มีเพดานรายวัน · ปกติได้ 1 ชิ้น, ถุงใหญ่ (10%) ได้ 2 ชิ้น, ถุงยักษ์ (2%) ได้ 3 ชิ้น (สุ่มแต่ละชิ้นแยกกัน)
- **ศึกแผนก:** แท็บแรกของตารางอันดับ รวมแต้มตามแผนก = หัวใจ ×1 + ทำลาย ×3 + สมาชิก ×5
- **Santa Live Ticker:** แถบข้อความวิ่งด้านล่างจอ ดึง Log สดจาก Upstash Redis เช่น "🚨 [ชื่อ A] เอาถังน้ำร้อนสาดตุ๊กตาของ [ชื่อ B] ละลายคาหน้าตึก!"

## 5. Database Schema (`schema.sql`) & Redis Keys

### Supabase PostgreSQL & Storage (`schema.sql`)

```sql
-- 1. ตารางหลักเก็บข้อมูลตุ๊กตาหิมะ
CREATE TABLE snowmen (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_uuid TEXT NOT NULL,
  owner_name TEXT NOT NULL,
  department TEXT NOT NULL,
  snowman_name TEXT NOT NULL,
  wish_message TEXT NOT NULL,
  pin_code TEXT NOT NULL,
  image_url TEXT NOT NULL,

  -- พิกัดบนลานหน้าตึก (เปอร์เซ็นต์ 8-92)
  pos_x FLOAT NOT NULL,
  pos_y FLOAT NOT NULL,

  -- ค่าพลังและสถิติการต่อสู้
  hp INT NOT NULL DEFAULT 100,
  max_hp INT NOT NULL DEFAULT 100,
  has_shield BOOLEAN NOT NULL DEFAULT FALSE, -- = shields > 0
  shields INT NOT NULL DEFAULT 0, -- โล่ซ้อนได้ 0-3 ชั้น
  status TEXT NOT NULL DEFAULT 'ALIVE', -- 'ALIVE' | 'MELTED'
  last_attacker_name TEXT,
  last_attacker_uuid TEXT,

  likes_count INT NOT NULL DEFAULT 0,
  destroyed_count INT NOT NULL DEFAULT 0,
  times_melted INT NOT NULL DEFAULT 0,

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_snowmen_likes ON snowmen (likes_count DESC);
CREATE INDEX idx_snowmen_destroyed ON snowmen (destroyed_count DESC);
CREATE INDEX idx_snowmen_melted ON snowmen (times_melted DESC);

-- 2. สร้าง Public Bucket สำหรับเก็บรูปตุ๊กตาหิมะ (.webp)
INSERT INTO storage.buckets (id, name, public)
VALUES ('snowmen', 'snowmen', true)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Public Read Snowmen"
ON storage.objects FOR SELECT
USING (bucket_id = 'snowmen');
```

### Upstash Redis Keys

| Key | Value | หน้าที่ |
|-----|-------|--------|
| `cooldown:attack:{player_uuid}` | `"1"`, EX 30 | กันสแปมปาหิมะ |
| `like:{player_uuid}:{snowman_id}:{YYYY-MM-DD}` | `"1"`, EX 86400 | กันกดไลก์ซ้ำในวันเดียว |
| `village:ticker` | List | ข้อความอีเวนต์ + การโจมตี (`\u0001fx` + JSON) รวม 60 รายการ (`LPUSH` + `LTRIM 0 59`) |

## 6. API Routes (`src/app/api/...`)

- `GET /api/village` — ดึงรายการ snowmen ทั้งหมดจาก Supabase + รายการ `village:ticker` ล่าสุดจาก Redis (Client Polling ทุก 8 วินาที)
- `POST /api/snowmen` — รับ FormData (ไฟล์รูป .webp + ข้อมูลผู้สร้าง + has_shield), อัปโหลดรูปขึ้น Supabase Storage ผ่าน `SUPABASE_SERVICE_ROLE_KEY`, สุ่มพิกัด (pos_x, pos_y) ไม่ให้ทับตัวเดิม, บันทึกลงตาราง snowmen และ Push ข่าวลง `village:ticker`
- `POST /api/snowmen/[id]/like` — เช็กโควตาใน Redis (วันละครั้งต่อตัว) แล้วบวก likes_count
- `DELETE /api/snowmen/[id]/like` — ยกเลิกหัวใจที่กดให้ตัวนี้วันนี้ (ลบคีย์ Redis แล้วลด likes_count)
- `POST /api/snowmen/[id]/attack` — รับ weapon_type (`snowball` | `hairdryer` | `hot_water`), เช็ก Redis Cooldown (ยกเว้นอาวุธพิเศษ), หัก has_shield หรือลด hp, หาก hp <= 0 เปลี่ยน status = 'MELTED' บันทึกชื่อคนทำลาย + บวก destroyed_count ของคนโจมตี และ Push ข่าวลง `village:ticker`
- `POST /api/snowmen/[id]/revive` — ยืนยัน owner_uuid หรือ pin_code แล้วรีเซ็ต hp = max_hp, status = 'ALIVE'

## 7. Environment

`.env.example`: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`

ภาพตึกออฟฟิศ 3D Day/Night (`public/office-day.png`, `public/office-night.png`) จะนำมาวางทีหลัง — ระหว่างนี้ใช้ฉาก SVG/CSS เป็นค่าเริ่มต้น
