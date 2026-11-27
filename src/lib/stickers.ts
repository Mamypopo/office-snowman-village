/** ชิ้นส่วนสำเร็จรูป SVG สำหรับสตูดิโอปั้นตุ๊กตา (ขนาดเป็นพิกเซลบน canvas 300x360) */
export interface StickerDef {
  id: string;
  label: string;
  w: number;
  h: number;
  /** แปะแล้วตุ๊กตาได้โล่ (has_shield) */
  shield?: boolean;
  svg: string;
}

const svg = (vb: string, body: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}">${body}</svg>`;

export const STICKERS: StickerDef[] = [
  {
    id: "santa_hat",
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
];

export const STICKER_MAP = Object.fromEntries(STICKERS.map((s) => [s.id, s])) as Record<string, StickerDef>;

export function stickerUrl(def: StickerDef) {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(def.svg)}`;
}
