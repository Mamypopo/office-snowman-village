/** ชิ้นส่วนสำเร็จรูป SVG สำหรับสตูดิโอปั้นตุ๊กตา (ขนาดเป็นพิกเซลบน canvas 300x360) */
export type StickerCat = "hat" | "face" | "wear" | "item" | "deco";

export const STICKER_CATS: { id: StickerCat; label: string }[] = [
  { id: "hat", label: "🎩 หัว" },
  { id: "face", label: "😊 หน้า" },
  { id: "wear", label: "🧣 ชุด" },
  { id: "item", label: "☕ ของใช้" },
  { id: "deco", label: "✨ ตกแต่ง" },
];

export interface StickerDef {
  id: string;
  label: string;
  w: number;
  h: number;
  cat?: StickerCat;
  /** แปะแล้วตุ๊กตาได้โล่ (has_shield) */
  shield?: boolean;
  svg: string;
  /** รูปที่ผู้เล่นอัปโหลดเอง (data URL) — ใช้แทน svg */
  src?: string;
}

const svg = (vb: string, body: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}">${body}</svg>`;

export const STICKERS: StickerDef[] = [
  {
    id: "santa_hat",
    cat: "hat",
    label: "หมวกซานต้า",
    w: 96,
    h: 78,
    svg: svg(
      "0 0 120 100",
      `<path d="M14 78 C 30 30, 62 6, 92 14 C 104 18, 108 30, 104 44 C 96 34, 84 32, 80 40 C 76 54, 92 62, 100 78 Z" fill="#d62f43"/>
       <path d="M30 60 C 46 34, 66 20, 88 20" stroke="#ff6b7a" stroke-width="5" fill="none" stroke-linecap="round" opacity=".5"/>
       <rect x="6" y="72" width="104" height="22" rx="11" fill="#fff"/>
       <rect x="6" y="72" width="104" height="22" rx="11" fill="none" stroke="#dbe7f3" stroke-width="2"/>
       <circle cx="104" cy="48" r="13" fill="#fff" stroke="#dbe7f3" stroke-width="2"/>`,
    ),
  },
  {
    id: "beanie",
    cat: "hat",
    label: "หมวกไหมพรม",
    w: 90,
    h: 74,
    svg: svg(
      "0 0 110 90",
      `<circle cx="55" cy="12" r="11" fill="#f4c152"/>
       <path d="M10 70 C 10 30, 30 18, 55 18 C 80 18, 100 30, 100 70 Z" fill="#2f8f5b"/>
       <path d="M14 46 H96 M12 58 H98" stroke="#f4c152" stroke-width="6"/>
       <path d="M30 26 L 34 66 M55 20 V68 M80 26 L76 66" stroke="#257249" stroke-width="3" opacity=".6"/>
       <rect x="4" y="66" width="102" height="20" rx="8" fill="#d62f43"/>
       <path d="M12 70 V84 M24 70 V84 M36 70 V84 M48 70 V84 M60 70 V84 M72 70 V84 M84 70 V84 M96 70 V84" stroke="#a8202f" stroke-width="3"/>`,
    ),
  },
  {
    id: "antlers",
    cat: "hat",
    label: "เขากวางเรนเดียร์",
    w: 130,
    h: 76,
    svg: svg(
      "0 0 160 94",
      `<g fill="none" stroke="#8a5a32" stroke-width="9" stroke-linecap="round" stroke-linejoin="round">
         <path d="M58 90 C 52 60, 40 40, 22 22 M42 46 L 14 44 M48 62 L 22 72 M30 30 L 32 6"/>
         <path d="M102 90 C 108 60, 120 40, 138 22 M118 46 L 146 44 M112 62 L 138 72 M130 30 L 128 6"/>
       </g>
       <circle cx="80" cy="84" r="8" fill="#d62f43"/>`,
    ),
  },
  {
    id: "carrot_nose",
    cat: "face",
    label: "จมูกแครอท",
    w: 58,
    h: 26,
    svg: svg(
      "0 0 80 36",
      `<path d="M4 18 C 4 6, 14 4, 20 6 L 78 16 C 80 17, 80 19, 78 20 L 20 30 C 14 32, 4 30, 4 18 Z" fill="#f08a24"/>
       <path d="M30 10 L 34 16 M44 12 L 46 18 M56 14 L 58 19 M36 26 L 40 21" stroke="#c76612" stroke-width="2.5" stroke-linecap="round"/>
       <path d="M8 14 C 10 10, 14 9, 18 10" stroke="#ffc07a" stroke-width="3" fill="none" stroke-linecap="round"/>`,
    ),
  },
  {
    id: "sunglasses",
    cat: "face",
    label: "แว่นกันแดด",
    w: 96,
    h: 34,
    svg: svg(
      "0 0 120 42",
      `<path d="M4 8 H116" stroke="#1d1d24" stroke-width="5" stroke-linecap="round"/>
       <path d="M8 8 H52 C 52 30, 44 38, 30 38 C 16 38, 8 30, 8 8 Z" fill="#1d1d24"/>
       <path d="M68 8 H112 C 112 30, 104 38, 90 38 C 76 38, 68 30, 68 8 Z" fill="#1d1d24"/>
       <path d="M52 12 C 56 8, 64 8, 68 12" stroke="#1d1d24" stroke-width="5" fill="none"/>
       <path d="M16 14 L 26 14 M76 14 L 86 14" stroke="#8fd3ff" stroke-width="4" stroke-linecap="round" opacity=".8"/>`,
    ),
  },
  {
    id: "cartoon_eyes",
    cat: "face",
    label: "ตาการ์ตูน",
    w: 76,
    h: 40,
    svg: svg(
      "0 0 96 50",
      `<ellipse cx="24" cy="25" rx="20" ry="23" fill="#fff" stroke="#1d1d24" stroke-width="3"/>
       <ellipse cx="72" cy="25" rx="20" ry="23" fill="#fff" stroke="#1d1d24" stroke-width="3"/>
       <circle cx="28" cy="29" r="10" fill="#1d1d24"/>
       <circle cx="68" cy="29" r="10" fill="#1d1d24"/>
       <circle cx="31" cy="25" r="3.5" fill="#fff"/>
       <circle cx="71" cy="25" r="3.5" fill="#fff"/>`,
    ),
  },
  {
    id: "scarf",
    cat: "wear",
    label: "ผ้าพันคอ",
    w: 120,
    h: 72,
    svg: svg(
      "0 0 140 84",
      `<path d="M6 20 C 30 34, 110 34, 134 20 L 134 36 C 110 50, 30 50, 6 36 Z" fill="#d62f43"/>
       <path d="M92 38 L 112 40 L 116 80 L 96 82 Z" fill="#d62f43"/>
       <path d="M24 30 V44 M44 34 V48 M64 35 V49 M84 34 V48 M104 30 V44" stroke="#fff" stroke-width="5" opacity=".9"/>
       <path d="M96 56 L 114 55 M97 68 L 115 67" stroke="#fff" stroke-width="5"/>
       <path d="M98 82 V 90 M104 82 V 90 M110 81 V 89" stroke="#a8202f" stroke-width="3"/>`,
    ),
  },
  {
    id: "necktie",
    cat: "wear",
    label: "เนกไท",
    w: 36,
    h: 84,
    svg: svg(
      "0 0 40 100",
      `<path d="M10 4 H30 L 26 18 H14 Z" fill="#1f4fa3"/>
       <path d="M14 18 H26 L 34 78 L 20 96 L 6 78 Z" fill="#2a63c9"/>
       <path d="M10 40 L 30 30 M8 60 L 32 48 M10 78 L 32 66" stroke="#f4c152" stroke-width="3"/>`,
    ),
  },
  {
    id: "coffee_mug",
    cat: "item",
    label: "แก้วกาแฟ",
    w: 58,
    h: 66,
    svg: svg(
      "0 0 70 80",
      `<path d="M20 4 C 14 10, 26 14, 20 20 M34 2 C 28 8, 40 12, 34 18" stroke="#c9d6e6" stroke-width="3" fill="none" stroke-linecap="round"/>
       <path d="M50 38 C 66 38, 66 62, 50 62" stroke="#f5f5f5" stroke-width="7" fill="none"/>
       <path d="M6 26 H54 L 50 74 C 50 77, 48 78, 46 78 H14 C 12 78, 10 77, 10 74 Z" fill="#f5f5f5" stroke="#cfd9e5" stroke-width="2"/>
       <ellipse cx="30" cy="27" rx="24" ry="5" fill="#6b3d22"/>
       <path d="M18 46 C 18 40, 26 40, 30 46 C 34 40, 42 40, 42 46 C 42 54, 30 60, 30 60 C 30 60, 18 54, 18 46 Z" fill="#d62f43"/>`,
    ),
  },
  {
    id: "keyboard",
    cat: "item",
    label: "คีย์บอร์ด",
    w: 110,
    h: 44,
    svg: svg(
      "0 0 130 52",
      `<rect x="2" y="2" width="126" height="48" rx="8" fill="#3b4252"/>
       <g fill="#e5e9f0">
         ${Array.from({ length: 10 }, (_, i) => `<rect x="${8 + i * 12}" y="8" width="9" height="9" rx="2"/>`).join("")}
         ${Array.from({ length: 9 }, (_, i) => `<rect x="${13 + i * 12}" y="20" width="9" height="9" rx="2"/>`).join("")}
         <rect x="30" y="33" width="70" height="10" rx="3"/>
         <rect x="8" y="33" width="18" height="10" rx="3"/><rect x="104" y="33" width="18" height="10" rx="3"/>
       </g>
       <rect x="56" y="8" width="9" height="9" rx="2" fill="#d62f43"/>`,
    ),
  },
  {
    id: "gift_box",
    cat: "deco",
    label: "กล่องของขวัญ",
    w: 62,
    h: 64,
    svg: svg(
      "0 0 80 82",
      `<path d="M40 22 C 26 4, 10 10, 20 20 C 26 24, 36 24, 40 22 C 54 4, 70 10, 60 20 C 54 24, 44 24, 40 22 Z" fill="#f4c152" stroke="#c99a2e" stroke-width="2"/>
       <rect x="6" y="22" width="68" height="16" rx="3" fill="#e04358"/>
       <rect x="10" y="38" width="60" height="40" rx="3" fill="#d62f43"/>
       <rect x="34" y="22" width="12" height="56" fill="#f4c152"/>
       <rect x="10" y="38" width="60" height="4" fill="#a8202f" opacity=".5"/>`,
    ),
  },
  {
    id: "helmet",
    cat: "hat",
    label: "หมวกกันน็อก",
    w: 104,
    h: 66,
    shield: true,
    svg: svg(
      "0 0 124 80",
      `<path d="M14 62 C 14 26, 36 8, 62 8 C 88 8, 110 26, 110 62 Z" fill="#f7c331"/>
       <path d="M52 10 H72 V62 H52 Z" fill="#ffd862"/>
       <path d="M26 56 C 28 34, 40 20, 54 14" stroke="#fff4c4" stroke-width="5" fill="none" stroke-linecap="round" opacity=".8"/>
       <rect x="2" y="58" width="120" height="16" rx="8" fill="#e0a91a"/>
       <rect x="44" y="34" width="36" height="16" rx="4" fill="#1d4f91"/>
       <text x="62" y="46" font-size="11" font-family="sans-serif" font-weight="700" fill="#fff" text-anchor="middle">SAFE</text>`,
    ),
  },
  {
    id: "ice_shield",
    cat: "deco",
    label: "โล่น้ำแข็ง",
    w: 70,
    h: 84,
    shield: true,
    svg: svg(
      "0 0 80 96",
      `<defs><linearGradient id="ice" x1="0" y1="0" x2="1" y2="1">
         <stop offset="0" stop-color="#e8f7ff"/><stop offset=".5" stop-color="#9ad8f5"/><stop offset="1" stop-color="#4aa8de"/>
       </linearGradient></defs>
       <path d="M40 4 L 74 16 C 74 52, 62 78, 40 92 C 18 78, 6 52, 6 16 Z" fill="url(#ice)" stroke="#ffffff" stroke-width="4"/>
       <path d="M40 22 V72 M22 34 L 58 60 M58 34 L 22 60" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".9"/>
       <path d="M18 22 L 30 18 M16 32 L 20 30" stroke="#fff" stroke-width="3" stroke-linecap="round"/>`,
    ),
  },
  // ---------- หัว ----------
  {
    id: "earmuffs",
    cat: "hat",
    label: "ที่ปิดหูขนฟู",
    w: 112,
    h: 70,
    svg: svg(
      "0 0 120 76",
      `<path d="M18 52 C 18 12, 102 12, 102 52" stroke="#c8243a" stroke-width="7" fill="none" stroke-linecap="round"/>
       <path d="M24 40 C 30 22, 90 22, 96 40" stroke="#ff6b7a" stroke-width="2" fill="none" opacity=".6"/>
       <g fill="#ffffff" stroke="#dbe7f3" stroke-width="1.5">
         <circle cx="17" cy="54" r="15"/><circle cx="8" cy="46" r="7"/><circle cx="26" cy="44" r="7"/><circle cx="7" cy="62" r="7"/><circle cx="27" cy="64" r="7"/><circle cx="17" cy="68" r="6"/>
         <circle cx="103" cy="54" r="15"/><circle cx="94" cy="44" r="7"/><circle cx="112" cy="46" r="7"/><circle cx="93" cy="64" r="7"/><circle cx="113" cy="62" r="7"/><circle cx="103" cy="68" r="6"/>
       </g>
       <circle cx="17" cy="54" r="8" fill="#ffd1dc"/><circle cx="103" cy="54" r="8" fill="#ffd1dc"/>`,
    ),
  },
  {
    id: "headphones",
    cat: "hat",
    label: "หูฟัง",
    w: 112,
    h: 76,
    svg: svg(
      "0 0 120 82",
      `<path d="M16 52 C 16 6, 104 6, 104 52" stroke="#2b2f45" stroke-width="8" fill="none" stroke-linecap="round"/>
       <path d="M26 30 C 40 14, 80 14, 94 30" stroke="#5b6283" stroke-width="2" fill="none" opacity=".7"/>
       <rect x="2" y="40" width="24" height="38" rx="10" fill="#3d7be0"/><rect x="94" y="40" width="24" height="38" rx="10" fill="#3d7be0"/>
       <rect x="20" y="46" width="9" height="26" rx="4" fill="#2b2f45"/><rect x="91" y="46" width="9" height="26" rx="4" fill="#2b2f45"/>
       <path d="M8 48 V70" stroke="#8fb6f2" stroke-width="3" stroke-linecap="round"/><path d="M100 48 V70" stroke="#8fb6f2" stroke-width="3" stroke-linecap="round"/>`,
    ),
  },
  // ---------- หน้า ----------
  {
    id: "mouth_smile",
    cat: "face",
    label: "ปากยิ้ม",
    w: 58,
    h: 26,
    svg: svg("0 0 60 26", `<path d="M6 6 Q 30 30, 54 6" stroke="#2b2b35" stroke-width="5" fill="none" stroke-linecap="round"/>`),
  },
  {
    id: "mouth_grin",
    cat: "face",
    label: "ยิ้มเห็นฟัน",
    w: 54,
    h: 32,
    svg: svg(
      "0 0 56 32",
      `<path d="M4 5 H52 Q 50 30, 28 30 Q 6 30, 4 5 Z" fill="#5a1e2b"/>
       <path d="M8 5 H48 V11 Q 28 14, 8 11 Z" fill="#fff"/>
       <ellipse cx="28" cy="24" rx="10" ry="5" fill="#ff7b8e"/>`,
    ),
  },
  {
    id: "mouth_tongue",
    cat: "face",
    label: "แลบลิ้น",
    w: 52,
    h: 38,
    svg: svg(
      "0 0 54 38",
      `<path d="M20 13 Q 20 35, 28 35 Q 36 35, 36 13 Z" fill="#ff7b8e" stroke="#d9566b" stroke-width="1.5"/>
       <path d="M28 17 V28" stroke="#d9566b" stroke-width="1.5" stroke-linecap="round"/>
       <path d="M4 8 Q 27 24, 50 8" stroke="#2b2b35" stroke-width="5" fill="none" stroke-linecap="round"/>`,
    ),
  },
  {
    id: "cheeks",
    cat: "face",
    label: "แก้มชมพู",
    w: 92,
    h: 22,
    svg: svg(
      "0 0 92 22",
      `<ellipse cx="14" cy="11" rx="13" ry="8" fill="#ff9fb2" opacity=".75"/><ellipse cx="78" cy="11" rx="13" ry="8" fill="#ff9fb2" opacity=".75"/>
       <path d="M8 9 L11 13 M14 8 L17 12 M72 9 L75 13 M78 8 L81 12" stroke="#fff" stroke-width="1.5" stroke-linecap="round" opacity=".8"/>`,
    ),
  },
  {
    id: "eyebrows",
    cat: "face",
    label: "คิ้ว",
    w: 88,
    h: 22,
    svg: svg(
      "0 0 88 22",
      `<path d="M6 16 Q 18 3, 34 9" stroke="#3b2a20" stroke-width="5" fill="none" stroke-linecap="round"/>
       <path d="M54 9 Q 70 3, 82 16" stroke="#3b2a20" stroke-width="5" fill="none" stroke-linecap="round"/>`,
    ),
  },
  // ---------- ชุด ----------
  {
    id: "mitten",
    cat: "wear",
    label: "ถุงมือ",
    w: 42,
    h: 54,
    svg: svg(
      "0 0 44 56",
      `<ellipse cx="34" cy="24" rx="7" ry="11" transform="rotate(30 34 24)" fill="#d6304a"/>
       <path d="M6 20 C 6 4, 32 4, 32 20 V42 H6 Z" fill="#e23a55"/>
       <path d="M10 18 H28 M10 26 H28" stroke="#fff" stroke-width="2.5" stroke-dasharray="3 3" opacity=".85"/>
       <rect x="3" y="40" width="32" height="13" rx="5" fill="#fff" stroke="#dbe7f3" stroke-width="1.5"/>`,
    ),
  },
  {
    id: "name_badge",
    cat: "wear",
    label: "ป้ายชื่อพนักงาน",
    w: 62,
    h: 82,
    svg: svg(
      "0 0 64 84",
      `<path d="M14 0 L28 30 M50 0 L36 30" stroke="#3d7be0" stroke-width="5" stroke-linecap="round"/>
       <rect x="25" y="26" width="14" height="9" rx="2" fill="#9aa3b5"/>
       <rect x="4" y="32" width="56" height="48" rx="6" fill="#fff" stroke="#cbd5e1" stroke-width="2"/>
       <path d="M4 44 V38 Q 4 32, 10 32 H54 Q 60 32, 60 38 V44 Z" fill="#c8243a"/>
       <text x="32" y="41.5" font-size="7.5" font-family="sans-serif" font-weight="700" fill="#fff" text-anchor="middle">SEMED</text>
       <circle cx="18" cy="61" r="9" fill="#dbeafe"/><circle cx="18" cy="58" r="3.5" fill="#94a3b8"/><path d="M11 67 Q 18 60, 25 67" fill="#94a3b8"/>
       <rect x="31" y="54" width="23" height="4" rx="2" fill="#94a3b8"/><rect x="31" y="62" width="16" height="4" rx="2" fill="#cbd5e1"/>`,
    ),
  },
  // ---------- ของใช้ ----------
  {
    id: "laptop",
    cat: "item",
    label: "แล็ปท็อป",
    w: 104,
    h: 72,
    svg: svg(
      "0 0 120 84",
      `<rect x="16" y="4" width="88" height="58" rx="5" fill="#2b2f45"/>
       <rect x="22" y="10" width="76" height="46" rx="2" fill="#7cc4ef"/>
       <path d="M28 50 L52 16 H66 L42 50 Z" fill="#fff" opacity=".25"/>
       <path d="M60 24 l5 9 l-5 9 l-5 -9 z" stroke="#fff" stroke-width="2" fill="none" opacity=".9"/>
       <path d="M4 64 H116 L108 78 Q 107 80, 104 80 H16 Q 13 80, 12 78 Z" fill="#c3cad8"/>
       <rect x="50" y="67" width="20" height="5" rx="2" fill="#a8b0c0"/>`,
    ),
  },
  {
    id: "lunchbox",
    cat: "item",
    label: "ปิ่นโต",
    w: 58,
    h: 84,
    svg: svg(
      "0 0 64 92",
      `<path d="M14 28 V10 Q 14 4, 20 4 H44 Q 50 4, 50 10 V28" stroke="#8a96a8" stroke-width="4" fill="none"/>
       <rect x="8" y="24" width="48" height="21" rx="5" fill="#3fa36b"/>
       <rect x="8" y="46" width="48" height="21" rx="5" fill="#e7a83a"/>
       <rect x="8" y="68" width="48" height="21" rx="5" fill="#d6304a"/>
       <path d="M8 34 H56 M8 56 H56 M8 78 H56" stroke="#fff" stroke-width="2" opacity=".55"/>
       <circle cx="32" cy="24" r="4" fill="#8a96a8"/>`,
    ),
  },
  {
    id: "broom",
    cat: "item",
    label: "ไม้กวาด",
    w: 44,
    h: 120,
    svg: svg(
      "0 0 44 120",
      `<rect x="19" y="0" width="6" height="76" rx="3" fill="#8b5a2b"/>
       <path d="M12 78 H32 L42 117 Q 42 119, 40 119 H4 Q 2 119, 2 117 Z" fill="#e7c26a"/>
       <path d="M14 80 L8 117 M19 80 L16 117 M25 80 L28 117 M30 80 L36 117" stroke="#c79a3d" stroke-width="1.6"/>
       <rect x="13" y="72" width="18" height="9" rx="2" fill="#c8243a"/>`,
    ),
  },
  // ---------- ตกแต่ง ----------
  {
    id: "bell",
    cat: "deco",
    label: "กระดิ่ง",
    w: 58,
    h: 62,
    svg: svg(
      "0 0 64 68",
      `<path d="M32 14 C 18 14, 14 28, 14 40 C 14 48, 8 50, 8 55 H56 C 56 50, 50 48, 50 40 C 50 28, 46 14, 32 14 Z" fill="#f4c152" stroke="#d39b22" stroke-width="2"/>
       <path d="M22 26 C 20 32, 20 38, 20 44" stroke="#fff3c4" stroke-width="4" fill="none" stroke-linecap="round"/>
       <circle cx="32" cy="59" r="6" fill="#d39b22"/>
       <path d="M32 14 C 22 2, 12 6, 18 14 Z M32 14 C 42 2, 52 6, 46 14 Z" fill="#c8243a"/><circle cx="32" cy="13" r="4" fill="#a81f33"/>`,
    ),
  },
  {
    id: "star",
    cat: "deco",
    label: "ดาว",
    w: 62,
    h: 60,
    svg: svg(
      "0 0 100 96",
      `<polygon points="50,6 62,36 95,37 69,58 79,90 50,72 21,90 31,58 5,37 38,36" fill="#ffd447" stroke="#f2a81d" stroke-width="5" stroke-linejoin="round"/>
       <path d="M42 34 L48 22" stroke="#fff6c8" stroke-width="5" stroke-linecap="round"/>`,
    ),
  },
  {
    id: "string_lights",
    cat: "deco",
    label: "ไฟประดับ",
    w: 150,
    h: 46,
    svg: svg(
      "0 0 160 50",
      `<path d="M2 8 Q 40 30, 80 12 Q 120 -4, 158 16" stroke="#2f5d3a" stroke-width="2.5" fill="none"/>` +
        (
          [
            [16, 14, "#ff4d5e"],
            [40, 20, "#ffd447"],
            [64, 17, "#3ee07f"],
            [88, 10, "#4aa8de"],
            [112, 6, "#ff7ad9"],
            [136, 8, "#ffd447"],
          ] as const
        )
          .map(
            ([x, y, c]) =>
              `<rect x="${x - 3}" y="${y}" width="6" height="5" rx="1" fill="#2f5d3a"/><ellipse cx="${x}" cy="${y + 13}" rx="5.5" ry="8" fill="${c}"/><ellipse cx="${x - 1.5}" cy="${y + 10}" rx="1.6" ry="3" fill="#fff" opacity=".7"/>`,
          )
          .join(""),
    ),
  },
  ...moreStickers(),
];

/** ชุดเสริม: ของตกแต่งเพิ่มเติม (หัว / หน้า / ชุด / ของใช้ / ตกแต่ง) */
function moreStickers(): StickerDef[] {
  const heart = (cx: number, cy: number, k: number) =>
    `M${cx} ${cy + 14 * k} C ${cx - 22 * k} ${cy}, ${cx - 14 * k} ${cy - 16 * k}, ${cx} ${cy - 6 * k} C ${cx + 14 * k} ${cy - 16 * k}, ${cx + 22 * k} ${cy}, ${cx} ${cy + 14 * k} Z`;
  const star = (cx: number, cy: number, R: number, r: number) =>
    Array.from({ length: 10 }, (_, i) => {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const d = i % 2 ? r : R;
      return `${(cx + d * Math.cos(a)).toFixed(1)},${(cy + d * Math.sin(a)).toFixed(1)}`;
    }).join(" ");
  const arc = (n: number, cx: number, cy: number, rx: number, ry: number, f: (x: number, y: number, i: number) => string) =>
    Array.from({ length: n }, (_, i) => {
      const t = (i / (n - 1)) * Math.PI;
      return f(cx + rx * Math.cos(t), cy + ry * Math.sin(t), i);
    }).join("");

  return [
    // ---------- หัว ----------
    {
      id: "top_hat", cat: "hat", label: "หมวกทรงสูง", w: 84, h: 84,
      svg: svg("0 0 100 100",
        `<rect x="24" y="8" width="52" height="72" rx="4" fill="#23232e"/>
         <rect x="24" y="58" width="52" height="12" fill="#c8243a"/>
         <rect x="29" y="12" width="7" height="42" rx="3.5" fill="#3d3d4d"/>
         <ellipse cx="50" cy="84" rx="46" ry="10" fill="#23232e"/>
         <ellipse cx="50" cy="81" rx="30" ry="3.5" fill="#3d3d4d" opacity=".7"/>
         <path d="M64 62 C 66 52, 74 50, 78 54 C 74 56, 70 60, 64 62 Z" fill="#2f8f5b"/>
         <circle cx="64" cy="64" r="4.5" fill="#ff4d5e"/>`),
    },
    {
      id: "crown", cat: "hat", label: "มงกุฎ", w: 80, h: 56,
      svg: svg("-4 -2 108 74",
        `<path d="M8 60 L4 16 L28 36 L50 6 L72 36 L96 16 L92 60 Z" fill="#ffd447" stroke="#e0a21b" stroke-width="4" stroke-linejoin="round"/>
         <rect x="6" y="54" width="88" height="14" rx="4" fill="#f2b62c" stroke="#e0a21b" stroke-width="3"/>
         <circle cx="50" cy="42" r="7" fill="#e04a5c"/><circle cx="26" cy="47" r="5" fill="#4aa8de"/><circle cx="74" cy="47" r="5" fill="#3ee07f"/>
         <circle cx="4" cy="16" r="5" fill="#ffd447" stroke="#e0a21b" stroke-width="2"/><circle cx="50" cy="6" r="5" fill="#ffd447" stroke="#e0a21b" stroke-width="2"/><circle cx="96" cy="16" r="5" fill="#ffd447" stroke="#e0a21b" stroke-width="2"/>
         <path d="M20 48 L 28 26" stroke="#fff6c8" stroke-width="4" stroke-linecap="round" opacity=".7"/>`),
    },
    {
      id: "party_hat", cat: "hat", label: "หมวกปาร์ตี้", w: 58, h: 76,
      svg: svg("0 -2 80 102",
        `<path d="M40 8 L70 88 Q40 98 10 88 Z" fill="#4aa8de"/>
         <circle cx="40" cy="38" r="5" fill="#ffd447"/><circle cx="30" cy="62" r="5.5" fill="#ff4d5e"/><circle cx="53" cy="68" r="5" fill="#3ee07f"/><circle cx="45" cy="52" r="3.5" fill="#fff"/><circle cx="24" cy="80" r="3.5" fill="#fff"/>
         <path d="M10 88 Q40 98 70 88" stroke="#f4c152" stroke-width="6" fill="none" stroke-linecap="round"/>
         <circle cx="40" cy="8" r="8" fill="#ff7ad9"/>`),
    },
    {
      id: "chef_hat", cat: "hat", label: "หมวกเชฟ", w: 78, h: 78,
      svg: svg("0 0 100 100",
        `<path d="M22 60 C 2 58, 4 26, 26 28 C 26 6, 56 2, 60 20 C 72 4, 100 18, 86 40 C 100 50, 92 64, 78 62 Z" fill="#fff" stroke="#d6e2ef" stroke-width="3"/>
         <rect x="22" y="58" width="58" height="34" rx="4" fill="#fff" stroke="#d6e2ef" stroke-width="3"/>
         <path d="M36 64 V86 M51 64 V86 M66 64 V86" stroke="#e3ebf5" stroke-width="3"/>`),
    },
    {
      id: "cap", cat: "hat", label: "หมวกแก๊ป", w: 96, h: 56,
      svg: svg("0 0 122 70",
        `<path d="M14 56 C 14 18, 40 6, 62 6 C 86 6, 104 22, 104 56 Z" fill="#e04a5c"/>
         <path d="M60 7 V54 M36 13 C 31 26, 31 42, 33 54 M86 15 C 91 27, 91 42, 89 54" stroke="#b8323f" stroke-width="2.5" fill="none"/>
         <circle cx="60" cy="7" r="5" fill="#b8323f"/>
         <path d="M90 50 C 104 45, 120 50, 120 58 C 120 65, 100 65, 88 61 Z" fill="#b8323f"/>
         <rect x="12" y="51" width="94" height="9" rx="4.5" fill="#b8323f"/>
         <circle cx="46" cy="32" r="11" fill="#fff"/>
         <path d="M51 26 C 43 22, 39 31, 46 32 C 53 33, 51 42, 41 38" stroke="#e04a5c" stroke-width="3.5" fill="none" stroke-linecap="round"/>`),
    },
    {
      id: "grad_cap", cat: "hat", label: "หมวกรับปริญญา", w: 96, h: 66,
      svg: svg("0 0 120 82",
        `<path d="M30 38 V58 C 30 68, 90 68, 90 58 V38 Z" fill="#23232e"/>
         <polygon points="60,6 116,28 60,50 4,28" fill="#34343f" stroke="#15151d" stroke-width="2" stroke-linejoin="round"/>
         <path d="M60 28 L 98 38 V66" stroke="#f4c152" stroke-width="3" fill="none"/>
         <circle cx="60" cy="28" r="4.5" fill="#f4c152"/>
         <path d="M93 64 h10 l3 16 h-16 z" fill="#f4c152"/>`),
    },
    {
      id: "nurse_cap", cat: "hat", label: "หมวกพยาบาล", w: 72, h: 44,
      svg: svg("0 0 100 60",
        `<path d="M8 52 L16 14 C 30 6, 70 6, 84 14 L92 52 C 70 44, 30 44, 8 52 Z" fill="#fff" stroke="#d6e2ef" stroke-width="3" stroke-linejoin="round"/>
         <rect x="44" y="15" width="12" height="28" rx="2" fill="#e04a5c"/><rect x="36" y="23" width="28" height="12" rx="2" fill="#e04a5c"/>`),
    },
    {
      id: "halo", cat: "hat", label: "วงแหวนนางฟ้า", w: 76, h: 30,
      svg: svg("0 0 100 40",
        `<ellipse cx="50" cy="20" rx="44" ry="12" fill="none" stroke="#ffd447" stroke-width="8"/>
         <ellipse cx="50" cy="20" rx="44" ry="12" fill="none" stroke="#fff6c8" stroke-width="2.5" opacity=".9"/>`),
    },
    {
      id: "bow_head", cat: "hat", label: "โบว์แดง", w: 72, h: 46,
      svg: svg("0 0 100 64",
        `<path d="M44 36 L 34 60 M56 36 L 66 60" stroke="#e04a5c" stroke-width="8" stroke-linecap="round"/>
         <path d="M50 32 C 36 10, 6 4, 6 30 C 6 54, 36 52, 50 32 Z" fill="#e04a5c"/>
         <path d="M50 32 C 64 10, 94 4, 94 30 C 94 54, 64 52, 50 32 Z" fill="#e04a5c"/>
         <path d="M48 31 C 40 20, 20 15, 16 30 M52 31 C 60 20, 80 15, 84 30" stroke="#b8323f" stroke-width="3" fill="none"/>
         <ellipse cx="50" cy="32" rx="9" ry="11" fill="#c8243a"/>
         <ellipse cx="20" cy="22" rx="5" ry="3" fill="#fff" opacity=".55" transform="rotate(-30 20 22)"/>`),
    },
    {
      id: "cat_ears", cat: "hat", label: "ที่คาดหูแมว", w: 96, h: 50,
      svg: svg("0 0 120 62",
        `<path d="M8 58 C 22 30, 98 30, 112 58" stroke="#2b2b36" stroke-width="7" fill="none" stroke-linecap="round"/>
         <path d="M20 46 L 25 4 L 54 35 Z" fill="#2b2b36"/><path d="M28 37 L30 16 L45 33 Z" fill="#ff9fb8"/>
         <path d="M100 46 L 95 4 L 66 35 Z" fill="#2b2b36"/><path d="M92 37 L90 16 L75 33 Z" fill="#ff9fb8"/>`),
    },

    // ---------- หน้า ----------
    {
      id: "round_glasses", cat: "face", label: "แว่นกลม", w: 92, h: 38,
      svg: svg("0 0 120 50",
        `<circle cx="32" cy="26" r="19" fill="#bfe6ff" fill-opacity=".35" stroke="#8b5a2b" stroke-width="5"/>
         <circle cx="88" cy="26" r="19" fill="#bfe6ff" fill-opacity=".35" stroke="#8b5a2b" stroke-width="5"/>
         <path d="M51 24 Q 60 16, 69 24" stroke="#8b5a2b" stroke-width="5" fill="none"/>
         <path d="M13 22 L 3 18 M107 22 L117 18" stroke="#8b5a2b" stroke-width="5" stroke-linecap="round"/>
         <path d="M22 19 L 29 13 M78 19 L 85 13" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".85"/>`),
    },
    {
      id: "heart_eyes", cat: "face", label: "ตาหัวใจ", w: 90, h: 38,
      svg: svg("0 0 120 50",
        `<path d="${heart(32, 24, 1.3)}" fill="#ff4d6d" stroke="#d6334f" stroke-width="2.5"/>
         <path d="${heart(88, 24, 1.3)}" fill="#ff4d6d" stroke="#d6334f" stroke-width="2.5"/>
         <ellipse cx="22" cy="17" rx="4" ry="2.6" fill="#fff" opacity=".85" transform="rotate(-30 22 17)"/>
         <ellipse cx="78" cy="17" rx="4" ry="2.6" fill="#fff" opacity=".85" transform="rotate(-30 78 17)"/>`),
    },
    {
      id: "star_eyes", cat: "face", label: "ตาดาว", w: 90, h: 40,
      svg: svg("0 0 120 54",
        `<polygon points="${star(32, 28, 24, 10)}" fill="#ffd447" stroke="#e0a21b" stroke-width="3" stroke-linejoin="round"/>
         <polygon points="${star(88, 28, 24, 10)}" fill="#ffd447" stroke="#e0a21b" stroke-width="3" stroke-linejoin="round"/>
         <circle cx="27" cy="23" r="3" fill="#fff"/><circle cx="83" cy="23" r="3" fill="#fff"/>`),
    },
    {
      id: "sleepy_eyes", cat: "face", label: "ตาปรือ", w: 88, h: 30,
      svg: svg("0 0 120 40",
        `<path d="M10 18 Q 28 34, 46 18 M62 18 Q 80 34, 98 18" stroke="#1d1d24" stroke-width="6" fill="none" stroke-linecap="round"/>
         <path d="M14 24 L 9 30 M28 29 V 36 M42 24 L 47 30 M66 24 L 61 30 M80 29 V36 M94 24 L 99 30" stroke="#1d1d24" stroke-width="3" stroke-linecap="round"/>
         <path d="M104 2 h12 l-12 12 h12" stroke="#4aa8de" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`),
    },
    {
      id: "crying_eyes", cat: "face", label: "ตาร้องไห้", w: 86, h: 50,
      svg: svg("0 0 120 70",
        `<path d="M12 24 Q 30 8, 48 24 M72 24 Q 90 8, 108 24" stroke="#1d1d24" stroke-width="6" fill="none" stroke-linecap="round"/>
         <path d="M22 28 C 13 44, 14 58, 23 58 C 32 58, 32 44, 22 28 Z" fill="#6cc4ff" stroke="#3d9bd9" stroke-width="2"/>
         <path d="M98 28 C 89 44, 90 58, 99 58 C 108 58, 108 44, 98 28 Z" fill="#6cc4ff" stroke="#3d9bd9" stroke-width="2"/>
         <ellipse cx="19" cy="48" rx="2.5" ry="4" fill="#fff" opacity=".8"/><ellipse cx="95" cy="48" rx="2.5" ry="4" fill="#fff" opacity=".8"/>`),
    },
    {
      id: "mustache", cat: "face", label: "หนวด", w: 70, h: 26,
      svg: svg("0 0 120 44",
        `<path d="M60 14 C 50 4, 34 6, 26 16 C 18 26, 8 24, 2 16 C 4 32, 22 40, 38 34 C 48 30, 56 24, 60 22 C 64 24, 72 30, 82 34 C 98 40, 116 32, 118 16 C 112 24, 102 26, 94 16 C 86 6, 70 4, 60 14 Z" fill="#3a2414"/>
         <path d="M40 14 C 34 16, 30 20, 26 22" stroke="#5a3a22" stroke-width="3" fill="none" stroke-linecap="round"/>`),
    },
    {
      id: "santa_beard", cat: "face", label: "เคราซานต้า", w: 96, h: 88,
      svg: svg("0 0 120 110",
        `<path d="M6 10 C 4 50, 20 90, 60 106 C 100 90, 116 50, 114 10 C 100 30, 84 36, 60 36 C 36 36, 20 30, 6 10 Z" fill="#fff" stroke="#dbe7f3" stroke-width="3"/>
         <path d="M30 62 q6 -8 12 0 M54 74 q6 -8 12 0 M78 62 q6 -8 12 0 M42 90 q6 -8 12 0 M66 90 q6 -8 12 0" stroke="#dbe7f3" stroke-width="3" fill="none" stroke-linecap="round"/>
         <ellipse cx="60" cy="44" rx="10" ry="5" fill="#8a2a35"/>
         <path d="M60 30 C 48 16, 26 18, 18 30 C 30 40, 48 40, 60 34 C 72 40, 90 40, 102 30 C 94 18, 72 16, 60 30 Z" fill="#fff" stroke="#dbe7f3" stroke-width="3"/>`),
    },
    {
      id: "medical_mask", cat: "face", label: "หน้ากากอนามัย", w: 86, h: 50,
      svg: svg("0 0 120 70",
        `<path d="M24 16 C 10 14, 4 22, 4 30 C 4 40, 12 46, 24 46 M96 16 C 110 14, 116 22, 116 30 C 116 40, 108 46, 96 46" stroke="#e9eef5" stroke-width="3.5" fill="none"/>
         <path d="M24 14 C 44 8, 76 8, 96 14 L 96 50 C 80 64, 40 64, 24 50 Z" fill="#a6dcef" stroke="#7fc3dd" stroke-width="2"/>
         <path d="M26 26 H94 M26 36 H94 M28 46 H92" stroke="#7fc3dd" stroke-width="2.5"/>`),
    },
    {
      id: "mouth_o", cat: "face", label: "ปากอ้า", w: 26, h: 30,
      svg: svg("0 0 40 46",
        `<ellipse cx="20" cy="23" rx="15" ry="19" fill="#3a1a22"/><ellipse cx="20" cy="32" rx="8" ry="6" fill="#e5707e"/>`),
    },
    {
      id: "ice_mouth", cat: "face", label: "อมน้ำแข็ง", w: 54, h: 40,
      svg: svg("0 0 80 60",
        `<ellipse cx="38" cy="34" rx="22" ry="15" fill="#3a1a22"/>
         <g transform="rotate(-12 40 28)">
           <rect x="24" y="12" width="32" height="30" rx="6" fill="#d8f3ff" stroke="#8fd0f0" stroke-width="3"/>
           <path d="M30 18 H 40" stroke="#fff" stroke-width="4" stroke-linecap="round"/>
           <path d="M48 34 L 52 28" stroke="#a6dcf5" stroke-width="3" stroke-linecap="round"/>
         </g>
         <path d="M18 42 Q 38 56, 58 42" stroke="#e5707e" stroke-width="5" fill="none" stroke-linecap="round"/>
         <path d="M70 6 v12 M64 12 h12 M65.5 7.5 l9 9 M74.5 7.5 l-9 9" stroke="#6cc4ff" stroke-width="2" stroke-linecap="round"/>`),
    },
    {
      id: "sweat", cat: "face", label: "เหงื่อตก", w: 18, h: 26,
      svg: svg("0 0 30 44",
        `<path d="M15 2 C 6 18, 3 26, 3 31 C 3 38, 8 42, 15 42 C 22 42, 27 38, 27 31 C 27 26, 24 18, 15 2 Z" fill="#7fd0ff" stroke="#4aa8de" stroke-width="2"/>
         <ellipse cx="10" cy="31" rx="3" ry="5" fill="#fff" opacity=".7"/>`),
    },

    // ---------- ชุด ----------
    {
      id: "bow_tie", cat: "wear", label: "หูกระต่าย", w: 60, h: 30,
      svg: svg("0 0 100 50",
        `<path d="M50 25 L 8 6 C 2 14, 2 36, 8 44 Z" fill="#c8243a"/><path d="M50 25 L 92 6 C 98 14, 98 36, 92 44 Z" fill="#c8243a"/>
         <rect x="39" y="14" width="22" height="22" rx="5" fill="#a81f33"/>
         <circle cx="22" cy="19" r="3" fill="#fff"/><circle cx="19" cy="32" r="3" fill="#fff"/><circle cx="78" cy="19" r="3" fill="#fff"/><circle cx="81" cy="32" r="3" fill="#fff"/>`),
    },
    {
      id: "stethoscope", cat: "wear", label: "หูฟังหมอ", w: 84, h: 92,
      svg: svg("0 0 110 122",
        `<path d="M20 8 C 14 40, 30 64, 55 64 C 80 64, 96 40, 90 8" stroke="#2b2b36" stroke-width="6" fill="none" stroke-linecap="round"/>
         <circle cx="20" cy="8" r="5" fill="#9aa4b4"/><circle cx="90" cy="8" r="5" fill="#9aa4b4"/>
         <path d="M55 64 C 55 84, 40 90, 40 102" stroke="#2b2b36" stroke-width="6" fill="none" stroke-linecap="round"/>
         <circle cx="40" cy="108" r="12" fill="#c9d1dd" stroke="#8b95a6" stroke-width="3"/><circle cx="40" cy="108" r="5" fill="#8b95a6"/>`),
    },
    {
      id: "medal", cat: "wear", label: "เหรียญทอง", w: 44, h: 70,
      svg: svg("0 0 70 110",
        `<path d="M10 2 L30 60 H40 L24 2 Z" fill="#e04a5c"/><path d="M60 2 L40 60 H30 L46 2 Z" fill="#4aa8de"/>
         <circle cx="35" cy="80" r="25" fill="#ffd447" stroke="#e0a21b" stroke-width="4"/>
         <circle cx="35" cy="80" r="16" fill="none" stroke="#f2b62c" stroke-width="3"/>
         <path d="M30 73 L37 68 V92" stroke="#c98a12" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`),
    },
    {
      id: "garland", cat: "wear", label: "พวงมาลัย", w: 92, h: 92,
      svg: svg("0 0 120 120",
        `<path d="M58 100 L 52 118 M62 100 L 68 118 M60 100 V 120" stroke="#e04a5c" stroke-width="2.5"/>` +
          arc(21, 60, 10, 48, 80, (x, y, i) =>
            i % 3 === 2
              ? `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="7.5" fill="#ff9f1c" stroke="#e07b00" stroke-width="1.5"/>`
              : `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="7" fill="#fffdf4" stroke="#e8dfc6" stroke-width="1.5"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.2" fill="#9bcf6a"/>`,
          ) +
          `<circle cx="60" cy="98" r="9" fill="#e04a5c" stroke="#b8323f" stroke-width="2"/><circle cx="60" cy="98" r="4" fill="#ff7a8a"/>`),
    },
    {
      id: "santa_belt", cat: "wear", label: "เข็มขัดซานต้า", w: 130, h: 32,
      svg: svg("0 0 160 40",
        `<rect x="2" y="8" width="156" height="24" rx="6" fill="#23232e"/>
         <rect x="60" y="3" width="40" height="34" rx="5" fill="none" stroke="#ffd447" stroke-width="7"/>
         <rect x="76" y="14" width="22" height="12" fill="#23232e"/>
         <path d="M66 10 H 76" stroke="#fff6c8" stroke-width="2.5" stroke-linecap="round" opacity=".8"/>`),
    },
    {
      id: "pearls", cat: "wear", label: "สร้อยไข่มุก", w: 90, h: 56,
      svg: svg("0 0 120 76",
        arc(19, 60, 6, 52, 54, (x, y) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="5.5" fill="#fffaf0" stroke="#e6dcc8" stroke-width="1.5"/>`) +
          `<path d="${heart(60, 66, 0.55)}" fill="#ff7ad9" stroke="#d64fae" stroke-width="1.5"/>`),
    },

    // ---------- ของใช้ ----------
    {
      id: "smartphone", cat: "item", label: "มือถือ", w: 34, h: 62,
      svg: svg("0 0 50 90",
        `<rect x="2" y="2" width="46" height="86" rx="8" fill="#23232e"/>
         <rect x="6" y="10" width="38" height="66" rx="3" fill="#4aa8de"/>
         <path d="M6 56 L 44 30 V 76 H6 Z" fill="#6fc3f0" opacity=".6"/>
         <path d="${heart(25, 42, 0.6)}" fill="#fff"/>
         <circle cx="25" cy="82" r="3" fill="#555"/><rect x="18" y="5" width="14" height="2.5" rx="1.2" fill="#555"/>`),
    },
    {
      id: "bubble_tea", cat: "item", label: "ชานมไข่มุก", w: 40, h: 66,
      svg: svg("0 0 60 100",
        `<rect x="33" y="0" width="7" height="34" rx="3" fill="#e04a5c" transform="rotate(12 36 17)"/>
         <path d="M6 22 H54 L 48 94 Q 47 98, 43 98 H17 Q 13 98, 12 94 Z" fill="#e9d2b0" stroke="#c8a47a" stroke-width="2"/>
         <rect x="8" y="38" width="44" height="10" fill="#fff" opacity=".3"/>
         <circle cx="20" cy="88" r="4.5" fill="#3a2414"/><circle cx="31" cy="90" r="4.5" fill="#3a2414"/><circle cx="41" cy="87" r="4.5" fill="#3a2414"/><circle cx="25" cy="80" r="4.5" fill="#3a2414"/><circle cx="37" cy="79" r="4.5" fill="#3a2414"/>
         <path d="M4 22 Q30 8 56 22 Z" fill="#fff" stroke="#d6e2ef" stroke-width="2"/>`),
    },
    {
      id: "candy_cane", cat: "item", label: "ลูกกวาดไม้เท้า", w: 32, h: 66,
      svg: svg("0 0 50 110",
        `<path d="M14 104 V36 C 14 12, 42 12, 42 32" stroke="#d0d8e2" stroke-width="15" fill="none" stroke-linecap="round"/>
         <path d="M14 104 V36 C 14 12, 42 12, 42 32" stroke="#fff" stroke-width="11" fill="none" stroke-linecap="round"/>
         <path d="M14 104 V36 C 14 12, 42 12, 42 32" stroke="#e04a5c" stroke-width="11" fill="none" stroke-dasharray="7 7"/>`),
    },
    {
      id: "thermometer", cat: "item", label: "ปรอทวัดไข้", w: 20, h: 62,
      svg: svg("0 0 30 100",
        `<rect x="8" y="2" width="14" height="78" rx="7" fill="#fff" stroke="#9aa4b4" stroke-width="2"/>
         <rect x="12" y="30" width="6" height="52" fill="#e04a5c"/>
         <circle cx="15" cy="85" r="12" fill="#e04a5c" stroke="#b8323f" stroke-width="2"/>
         <path d="M22 14 h-5 M22 24 h-5 M22 34 h-5 M22 44 h-5 M22 54 h-5" stroke="#9aa4b4" stroke-width="2"/>
         <circle cx="11" cy="81" r="3" fill="#fff" opacity=".6"/>`),
    },
    {
      id: "clipboard", cat: "item", label: "แฟ้มเช็กลิสต์", w: 46, h: 60,
      svg: svg("0 0 70 92",
        `<rect x="2" y="6" width="66" height="84" rx="6" fill="#b5844f"/>
         <rect x="8" y="14" width="54" height="70" rx="2" fill="#fff"/>
         <rect x="22" y="0" width="26" height="14" rx="4" fill="#9aa4b4"/>
         <path d="M14 30 l4 4 l7 -8 M14 48 l4 4 l7 -8 M14 66 l4 4 l7 -8" stroke="#2f8f5b" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
         <path d="M31 31 H54 M31 49 H54 M31 67 H48" stroke="#c9d1dd" stroke-width="4" stroke-linecap="round"/>`),
    },
    {
      id: "balloon", cat: "item", label: "ลูกโป่ง", w: 40, h: 80,
      svg: svg("0 0 60 120",
        `<path d="M30 76 C 26 90, 36 100, 30 118" stroke="#9aa4b4" stroke-width="2" fill="none"/>
         <ellipse cx="30" cy="38" rx="26" ry="32" fill="#e04a5c"/>
         <path d="M26 69 L34 69 L30 77 Z" fill="#b8323f"/>
         <ellipse cx="19" cy="25" rx="5" ry="10" fill="#fff" opacity=".5" transform="rotate(-20 19 25)"/>`),
    },
    {
      id: "microphone", cat: "item", label: "ไมค์คาราโอเกะ", w: 28, h: 64,
      svg: svg("0 0 44 100",
        `<path d="M14 42 L 18 95 Q 22 100, 26 95 L 30 42 Z" fill="#23232e"/>
         <rect x="12" y="40" width="20" height="7" rx="2" fill="#ffd447"/>
         <circle cx="22" cy="22" r="20" fill="#c9d1dd" stroke="#8b95a6" stroke-width="3"/>
         <path d="M8 16 H36 M5 24 H39 M9 32 H35 M16 5 V39 M22 3 V41 M28 5 V39" stroke="#8b95a6" stroke-width="1.5"/>`),
    },
    {
      id: "snowball", cat: "item", label: "ก้อนหิมะ", w: 34, h: 34,
      svg: svg("0 0 50 50",
        `<circle cx="25" cy="25" r="22" fill="#fff" stroke="#cfe0f0" stroke-width="3"/>
         <path d="M12 32 C 18 40, 32 42, 40 32" stroke="#dfeaf6" stroke-width="5" fill="none" stroke-linecap="round"/>
         <circle cx="17" cy="17" r="4" fill="#eef5fc"/>`),
    },

    // ---------- ตกแต่ง ----------
    {
      id: "snowflake", cat: "deco", label: "เกล็ดหิมะ", w: 54, h: 54,
      svg: svg("-50 -50 100 100",
        [0, 60, 120, 180, 240, 300]
          .map((a) => `<g transform="rotate(${a})"><path d="M0 0 V-44 M0 -26 L-12 -38 M0 -26 L12 -38" stroke="#8fd0f0" stroke-width="7" stroke-linecap="round" fill="none"/><path d="M0 0 V-44 M0 -26 L-12 -38 M0 -26 L12 -38" stroke="#f2fbff" stroke-width="3" stroke-linecap="round" fill="none"/></g>`)
          .join("") + `<circle r="7" fill="#f2fbff" stroke="#8fd0f0" stroke-width="3"/>`),
    },
    {
      id: "heart", cat: "deco", label: "หัวใจ", w: 54, h: 48,
      svg: svg("0 0 100 90",
        `<path d="M50 84 C 10 58, 2 34, 14 18 C 26 2, 46 8, 50 24 C 54 8, 74 2, 86 18 C 98 34, 90 58, 50 84 Z" fill="#ff4d6d" stroke="#d6334f" stroke-width="4"/>
         <ellipse cx="27" cy="26" rx="8" ry="5" fill="#fff" opacity=".6" transform="rotate(-35 27 26)"/>`),
    },
    {
      id: "sparkles", cat: "deco", label: "วิบวับ", w: 58, h: 58,
      svg: svg("0 0 100 100",
        [
          [40, 44, 1],
          [78, 20, 0.5],
          [76, 76, 0.4],
        ]
          .map(([x, y, k]) => `<path transform="translate(${x} ${y}) scale(${k})" d="M0 -38 Q 4 -4, 38 0 Q 4 4, 0 38 Q -4 4, -38 0 Q -4 -4, 0 -38 Z" fill="#ffd447" stroke="#f2a81d" stroke-width="${3 / k}"/>`)
          .join("")),
    },
    {
      id: "holly", cat: "deco", label: "ใบฮอลลี่", w: 64, h: 44,
      svg: svg("0 0 100 70",
        `<path d="M50 38 C 40 20, 20 10, 4 14 C 10 18, 8 24, 14 26 C 8 30, 12 36, 18 36 C 14 42, 22 48, 50 38 Z" fill="#2f8f5b" stroke="#1f6b42" stroke-width="2"/>
         <path d="M50 38 C 60 20, 80 10, 96 14 C 90 18, 92 24, 86 26 C 92 30, 88 36, 82 36 C 86 42, 78 48, 50 38 Z" fill="#2f8f5b" stroke="#1f6b42" stroke-width="2"/>
         <path d="M48 36 C 36 26, 22 20, 10 18 M52 36 C 64 26, 78 20, 90 18" stroke="#1f6b42" stroke-width="2" fill="none"/>
         <circle cx="43" cy="40" r="8" fill="#e04a5c"/><circle cx="57" cy="40" r="8" fill="#e04a5c"/><circle cx="50" cy="31" r="8" fill="#e04a5c"/>
         <circle cx="40" cy="37" r="2.4" fill="#fff" opacity=".7"/><circle cx="54" cy="37" r="2.4" fill="#fff" opacity=".7"/><circle cx="47" cy="28" r="2.4" fill="#fff" opacity=".7"/>`),
    },
    {
      id: "mini_tree", cat: "deco", label: "ต้นคริสต์มาสจิ๋ว", w: 48, h: 68,
      svg: svg("0 0 70 100",
        `<rect x="29" y="82" width="12" height="14" rx="2" fill="#8b5a2b"/>
         <polygon points="35,12 60,50 10,50" fill="#2f8f5b"/>
         <polygon points="35,30 66,70 4,70" fill="#2f8f5b"/>
         <polygon points="35,48 70,86 0,86" fill="#257249"/>
         <circle cx="26" cy="44" r="4" fill="#e04a5c"/><circle cx="44" cy="60" r="4" fill="#ffd447"/><circle cx="22" cy="74" r="4" fill="#4aa8de"/><circle cx="50" cy="80" r="4" fill="#e04a5c"/><circle cx="36" cy="66" r="3" fill="#fff"/>
         <polygon points="${star(35, 12, 11, 4.5)}" fill="#ffd447" stroke="#e0a21b" stroke-width="2" stroke-linejoin="round"/>`),
    },
    {
      id: "gingerbread", cat: "deco", label: "คุกกี้ขิง", w: 50, h: 62,
      svg: svg("0 0 80 100",
        `<path d="M28 36 H52 L 72 46 Q 78 52, 70 58 L 54 52 L 58 78 L 66 90 Q 66 98, 58 96 L 40 80 L 22 96 Q 14 98, 14 90 L 22 78 L 26 52 L 10 58 Q 2 52, 8 46 Z" fill="#c07a3e" stroke="#9b5a26" stroke-width="2" stroke-linejoin="round"/>
         <circle cx="40" cy="22" r="17" fill="#c07a3e" stroke="#9b5a26" stroke-width="2"/>
         <circle cx="34" cy="19" r="2.6" fill="#fff"/><circle cx="46" cy="19" r="2.6" fill="#fff"/>
         <path d="M33 27 Q 40 33, 47 27" stroke="#fff" stroke-width="2.5" fill="none" stroke-linecap="round"/>
         <circle cx="40" cy="48" r="3" fill="#e04a5c"/><circle cx="40" cy="60" r="3" fill="#3ee07f"/>
         <path d="M12 50 q 3 -3, 6 0 M62 50 q 3 -3, 6 0 M18 88 q 3 -3, 6 0 M56 88 q 3 -3, 6 0" stroke="#fff" stroke-width="2.5" fill="none" stroke-linecap="round"/>`),
    },
    {
      id: "ornament", cat: "deco", label: "ลูกบอลคริสต์มาส", w: 42, h: 52,
      svg: svg("0 0 64 80",
        `<path d="M32 2 C 26 2, 26 10, 32 10 C 38 10, 38 2, 32 2" stroke="#c9a227" stroke-width="2.5" fill="none"/>
         <rect x="24" y="8" width="16" height="10" rx="2" fill="#f4c152" stroke="#c9a227" stroke-width="2"/>
         <circle cx="32" cy="46" r="29" fill="#4aa8de" stroke="#2f7fb5" stroke-width="3"/>
         <path d="M5 42 Q 32 54, 59 42 L 60 50 Q 32 62, 4 50 Z" fill="#fff" opacity=".9"/>
         <circle cx="18" cy="34" r="2.5" fill="#fff"/><circle cx="32" cy="30" r="2.5" fill="#fff"/><circle cx="46" cy="34" r="2.5" fill="#fff"/>
         <ellipse cx="20" cy="26" rx="7" ry="4" fill="#fff" opacity=".45" transform="rotate(-30 20 26)"/>`),
    },
  ];
}

export const STICKER_MAP = Object.fromEntries(STICKERS.map((s) => [s.id, s])) as Record<string, StickerDef>;

export function stickerUrl(def: StickerDef) {
  if (def.src) return def.src;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(def.svg)}`;
}
