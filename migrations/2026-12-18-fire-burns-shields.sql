-- =====================================================================
-- คบเพลิงเผาโล่ทิ้งทุกชั้น + ลด 40 HP (เดิม: ทะลุโล่ โล่ไม่แตก)
-- รันใน Supabase → SQL Editor · รันซ้ำได้ · เว็บเวอร์ชันเก่าใช้ต่อได้ตามปกติ
-- (ต้องรัน 2026-12-18-shields-fire.sql ไปก่อนแล้ว)
-- =====================================================================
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

REVOKE EXECUTE ON FUNCTION attack_snowman(UUID, INT, TEXT, TEXT, BOOLEAN) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION attack_snowman(UUID, INT, TEXT, TEXT, BOOLEAN) TO service_role;
