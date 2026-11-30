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
];

export const STICKER_MAP = Object.fromEntries(STICKERS.map((s) => [s.id, s])) as Record<string, StickerDef>;

export function stickerUrl(def: StickerDef) {
  if (def.src) return def.src;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(def.svg)}`;
}
