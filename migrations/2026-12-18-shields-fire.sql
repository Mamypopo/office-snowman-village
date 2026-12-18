-- =====================================================================
-- โล่ซ้อนได้สูงสุด 3 ชั้น + คบเพลิงทะลุโล่
-- รันใน Supabase → SQL Editor ก่อน push โค้ดเวอร์ชันใหม่
-- รันซ้ำได้ไม่พัง และโค้ดเวอร์ชันเก่าที่ยังออนไลน์อยู่ใช้ต่อได้ตามปกติ
-- =====================================================================

-- 1. จำนวนชั้นโล่ (has_shield ยังเก็บไว้ = shields > 0 ให้โค้ดเก่าอ่านได้)
ALTER TABLE snowmen ADD COLUMN IF NOT EXISTS shields INT NOT NULL DEFAULT 0;
UPDATE snowmen SET shields = 1 WHERE has_shield AND shields = 0;
ALTER TABLE snowmen DROP CONSTRAINT IF EXISTS snowmen_shields_range;
ALTER TABLE snowmen ADD CONSTRAINT snowmen_shields_range CHECK (shields BETWEEN 0 AND 3);

-- 2. ฟังก์ชันโจมตีตัวใหม่: โล่หักทีละชั้น · p_pierce = ทะลุโล่ (คบเพลิง) โล่ไม่แตก
DROP FUNCTION IF EXISTS attack_snowman(UUID, INT, TEXT, TEXT);
CREATE OR REPLACE FUNCTION attack_snowman(
  p_id UUID, p_damage INT, p_attacker_uuid TEXT, p_attacker_name TEXT, p_pierce BOOLEAN DEFAULT FALSE
) RETURNS JSONB
LANGUAGE plpgsql AS $$
DECLARE
  s snowmen%ROWTYPE;
  new_hp INT;
  sh INT;
BEGIN
  SELECT * INTO s FROM snowmen WHERE id = p_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('result', 'NOT_FOUND');
  END IF;

  -- นับโล่จากทั้งสองช่อง (เผื่อแถวที่โค้ดเก่าเขียนแค่ has_shield)
  sh := GREATEST(s.shields, CASE WHEN s.has_shield THEN 1 ELSE 0 END);

  IF s.status = 'MELTED' THEN
    RETURN jsonb_build_object('result', 'ALREADY_MELTED', 'hp', 0, 'max_hp', s.max_hp,
      'owner_name', s.owner_name, 'snowman_name', s.snowman_name, 'shields', sh);
  END IF;

  IF sh > 0 AND NOT p_pierce THEN
    UPDATE snowmen SET shields = sh - 1, has_shield = (sh - 1) > 0, updated_at = NOW() WHERE id = p_id;
    RETURN jsonb_build_object('result', 'SHIELD_BROKEN', 'hp', s.hp, 'max_hp', s.max_hp,
      'owner_name', s.owner_name, 'snowman_name', s.snowman_name, 'shields', sh - 1);
  END IF;

  new_hp := GREATEST(s.hp - p_damage, 0);

  IF new_hp = 0 THEN
    UPDATE snowmen
      SET hp = 0, status = 'MELTED',
          last_attacker_name = p_attacker_name, last_attacker_uuid = p_attacker_uuid,
          times_melted = times_melted + 1, updated_at = NOW()
      WHERE id = p_id;
    UPDATE snowmen SET destroyed_count = destroyed_count + 1, updated_at = NOW()
      WHERE owner_uuid = p_attacker_uuid;
    RETURN jsonb_build_object('result', 'MELTED', 'hp', 0, 'max_hp', s.max_hp,
      'owner_name', s.owner_name, 'snowman_name', s.snowman_name, 'shields', sh);
  END IF;

  UPDATE snowmen
    SET hp = new_hp,
        last_attacker_name = p_attacker_name, last_attacker_uuid = p_attacker_uuid,
        updated_at = NOW()
    WHERE id = p_id;
  RETURN jsonb_build_object('result', 'HIT', 'hp', new_hp, 'max_hp', s.max_hp,
    'owner_name', s.owner_name, 'snowman_name', s.snowman_name, 'shields', sh);
END;
$$;

REVOKE EXECUTE ON FUNCTION attack_snowman(UUID, INT, TEXT, TEXT, BOOLEAN) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION attack_snowman(UUID, INT, TEXT, TEXT, BOOLEAN) TO service_role;
