-- =====================================================================
-- Office Snowman Village — schema.sql
-- รันทั้งไฟล์ใน Supabase Dashboard → SQL Editor (รันซ้ำได้)
-- =====================================================================

-- 1. ตารางหลักเก็บข้อมูลตุ๊กตาหิมะ
CREATE TABLE IF NOT EXISTS snowmen (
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
  has_shield BOOLEAN NOT NULL DEFAULT FALSE, -- = shields > 0 (เก็บไว้ให้โค้ดเก่าอ่าน)
  shields INT NOT NULL DEFAULT 0 CONSTRAINT snowmen_shields_range CHECK (shields BETWEEN 0 AND 3), -- โล่ซ้อนได้ 3 ชั้น
  status TEXT NOT NULL DEFAULT 'ALIVE', -- 'ALIVE' | 'MELTED'
  last_attacker_name TEXT,
  last_attacker_uuid TEXT,

  likes_count INT NOT NULL DEFAULT 0,
  destroyed_count INT NOT NULL DEFAULT 0,
  times_melted INT NOT NULL DEFAULT 0,

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_snowmen_likes ON snowmen (likes_count DESC);
CREATE INDEX IF NOT EXISTS idx_snowmen_destroyed ON snowmen (destroyed_count DESC);
CREATE INDEX IF NOT EXISTS idx_snowmen_melted ON snowmen (times_melted DESC);
-- 1 คน = ตุ๊กตา 1 ตัว
CREATE UNIQUE INDEX IF NOT EXISTS idx_snowmen_owner ON snowmen (owner_uuid);

-- เปิด RLS โดยไม่มี policy: anon key อ่าน/เขียนตารางตรงๆ ไม่ได้ (กัน pin_code รั่ว)
-- ทุกการอ่าน/เขียนผ่าน API Route ที่ใช้ SUPABASE_SERVICE_ROLE_KEY
ALTER TABLE snowmen ENABLE ROW LEVEL SECURITY;

-- 2. สร้าง Public Bucket สำหรับเก็บรูปตุ๊กตาหิมะ (.webp)
INSERT INTO storage.buckets (id, name, public)
VALUES ('snowmen', 'snowmen', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Public Read Snowmen" ON storage.objects;
CREATE POLICY "Public Read Snowmen"
ON storage.objects FOR SELECT
USING (bucket_id = 'snowmen');

-- 3. ฟังก์ชันโจมตีแบบ atomic (ล็อกแถวกันปาพร้อมกันแล้ว HP เพี้ยน)
DROP FUNCTION IF EXISTS attack_snowman(UUID, INT, TEXT, TEXT);
CREATE OR REPLACE FUNCTION attack_snowman(
  p_id UUID, p_damage INT, p_attacker_uuid TEXT, p_attacker_name TEXT, p_pierce BOOLEAN DEFAULT FALSE
) RETURNS JSONB
LANGUAGE plpgsql AS $$
DECLARE
  s snowmen%ROWTYPE;
  new_hp INT;
  sh INT;
  burned INT;
BEGIN
  SELECT * INTO s FROM snowmen WHERE id = p_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('result', 'NOT_FOUND');
  END IF;

  -- นับโล่จากทั้งสองช่อง (เผื่อแถวที่โค้ดเก่าเขียนแค่ has_shield)
  sh := GREATEST(s.shields, CASE WHEN s.has_shield THEN 1 ELSE 0 END);

  IF s.status = 'MELTED' THEN
    RETURN jsonb_build_object('result', 'ALREADY_MELTED', 'hp', 0, 'max_hp', s.max_hp,
      'owner_name', s.owner_name, 'snowman_name', s.snowman_name, 'shields', sh, 'burned', 0);
  END IF;

  -- อาวุธปกติ: โล่แตก 1 ชั้น ไม่เสียเลือด
  IF sh > 0 AND NOT p_pierce THEN
    UPDATE snowmen SET shields = sh - 1, has_shield = (sh - 1) > 0, updated_at = NOW() WHERE id = p_id;
    RETURN jsonb_build_object('result', 'SHIELD_BROKEN', 'hp', s.hp, 'max_hp', s.max_hp,
      'owner_name', s.owner_name, 'snowman_name', s.snowman_name, 'shields', sh - 1, 'burned', 0);
  END IF;

  -- คบเพลิง (p_pierce): เผาโล่ทิ้งทุกชั้น แล้วโดนเนื้อเต็มๆ
  burned := CASE WHEN p_pierce THEN sh ELSE 0 END;
  new_hp := GREATEST(s.hp - p_damage, 0);

  IF new_hp = 0 THEN
    UPDATE snowmen
      SET hp = 0, status = 'MELTED',
          shields = sh - burned, has_shield = (sh - burned) > 0,
          last_attacker_name = p_attacker_name, last_attacker_uuid = p_attacker_uuid,
          times_melted = times_melted + 1, updated_at = NOW()
      WHERE id = p_id;
    UPDATE snowmen SET destroyed_count = destroyed_count + 1, updated_at = NOW()
      WHERE owner_uuid = p_attacker_uuid;
    RETURN jsonb_build_object('result', 'MELTED', 'hp', 0, 'max_hp', s.max_hp,
      'owner_name', s.owner_name, 'snowman_name', s.snowman_name, 'shields', sh - burned, 'burned', burned);
  END IF;

  UPDATE snowmen
    SET hp = new_hp,
        shields = sh - burned, has_shield = (sh - burned) > 0,
        last_attacker_name = p_attacker_name, last_attacker_uuid = p_attacker_uuid,
        updated_at = NOW()
    WHERE id = p_id;
  RETURN jsonb_build_object('result', 'HIT', 'hp', new_hp, 'max_hp', s.max_hp,
    'owner_name', s.owner_name, 'snowman_name', s.snowman_name, 'shields', sh - burned, 'burned', burned);
END;
$$;


-- 4. แท่น Top 3 เป็นเกียรติยศอย่างเดียว: ทุกตัว 100 HP เท่ากัน (เดิมให้ 300 + ฮีล 200 ซึ่งวนฮีลฟรีได้)
--    แอปไม่เรียกฟังก์ชันนี้แล้ว เก็บไว้ล้างค่าเก่า
CREATE OR REPLACE FUNCTION refresh_top3() RETURNS VOID
LANGUAGE plpgsql AS $$
BEGIN
  UPDATE snowmen SET max_hp = 100, hp = LEAST(hp, 100), updated_at = NOW()
    WHERE max_hp <> 100;
END;
$$;

-- 5. กดไลก์ (แอปไม่เรียกแล้ว: นับหัวใจใน API Route เอง)
CREATE OR REPLACE FUNCTION like_snowman(p_id UUID) RETURNS INT
LANGUAGE plpgsql AS $$
DECLARE
  new_count INT;
BEGIN
  UPDATE snowmen SET likes_count = likes_count + 1, updated_at = NOW()
    WHERE id = p_id RETURNING likes_count INTO new_count;
  IF new_count IS NULL THEN
    RETURN -1;
  END IF;
  PERFORM refresh_top3();
  RETURN new_count;
END;
$$;

-- ให้เรียกฟังก์ชันได้เฉพาะ service role (ผ่าน API Route)
REVOKE EXECUTE ON FUNCTION attack_snowman(UUID, INT, TEXT, TEXT, BOOLEAN) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION refresh_top3() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION like_snowman(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION attack_snowman(UUID, INT, TEXT, TEXT, BOOLEAN) TO service_role;
GRANT EXECUTE ON FUNCTION refresh_top3() TO service_role;
GRANT EXECUTE ON FUNCTION like_snowman(UUID) TO service_role;
