/**
 * ขบวนซานต้า (SVG วาดเอง) หันไปทางขวา: เลื่อน + ซานต้าโบกมือ + กวาง 2 ตัววิ่งควบ
 * ท่าทางขยับด้วย CSS keyframes (.sv-*) ใน globals.css
 */

const FUR = "#9a6a43";
const FUR_FAR = "#7d5333";
const MUZZLE = "#d6a77a";
const HOOF = "#3b2a20";

function Leg({ x, delay, far }: { x: number; delay: number; far?: boolean }) {
  return (
    <g transform={`translate(${x} 5)`}>
      <g className="sv-leg" style={{ animationDelay: `${delay}s` }}>
        <rect x={-2.6} y={0} width={5.2} height={24} rx={2.6} fill={far ? FUR_FAR : FUR} />
        <rect x={-3.2} y={21} width={6.4} height={5.5} rx={2} fill={HOOF} />
      </g>
    </g>
  );
}

function Deer({ x, delay, lead }: { x: number; delay: number; lead?: boolean }) {
  return (
    <g transform={`translate(${x} 62)`}>
      <g className="sv-bob" style={{ animationDelay: `${delay}s` }}>
        {/* ขาฝั่งไกล (สีเข้ม) */}
        <Leg x={-11} delay={delay + 0.12} far />
        <Leg x={17} delay={delay + 0.37} far />
        {/* หาง */}
        <ellipse cx={-25} cy={-6} rx={5.5} ry={3.8} fill="#f3e6d6" />
        {/* ตัว */}
        <ellipse cx={0} cy={0} rx={26} ry={13.5} fill={FUR} />
        <ellipse cx={2} cy={6} rx={17} ry={5.5} fill={MUZZLE} opacity={0.75} />
        {/* คอ + หัว */}
        <g className="sv-nod" style={{ animationDelay: `${delay}s` }}>
          <polygon points="13,-3 21,-27 32,-23 25,-1" fill={FUR} />
          <path
            d="M26 -33 C24 -42 20 -46 15 -50 M22.5 -42 L15 -42.5 M31 -33 C32 -43 36 -47 41 -52 M34.5 -43 L42 -42"
            stroke="#7a5232"
            strokeWidth={3.2}
            strokeLinecap="round"
            fill="none"
          />
          <ellipse cx={21} cy={-31} rx={6.5} ry={3} fill={FUR_FAR} transform="rotate(-28 21 -31)" />
          <ellipse cx={30} cy={-26} rx={10.5} ry={9} fill={FUR} />
          <ellipse cx={39} cy={-22.5} rx={7.5} ry={5.8} fill={MUZZLE} />
          <circle cx={45.5} cy={-24} r={lead ? 4 : 3.4} fill={lead ? "#e0344a" : HOOF} />
          {lead && <circle cx={45.5} cy={-24} r={7} fill="#ff6b7a" opacity={0.35} className="sv-tw" />}
          <circle cx={31} cy={-29.5} r={2} fill="#1f1a1a" />
          <circle cx={31.7} cy={-30.2} r={0.7} fill="#fff" />
          {/* ปลอกคอ + กระดิ่ง */}
          <ellipse cx={20} cy={-8} rx={4} ry={8.5} fill="#d63a3a" transform="rotate(-24 20 -8)" />
          <circle cx={22.5} cy={-0.5} r={3.2} fill="#f2c23a" stroke="#b8891c" strokeWidth={0.8} />
        </g>
        {/* ขาฝั่งใกล้ */}
        <Leg x={-15} delay={delay} />
        <Leg x={13} delay={delay + 0.25} />
      </g>
    </g>
  );
}

export default function SantaSleigh({ className }: { className?: string }) {
  return (
    <svg viewBox="-34 0 330 104" className={className} aria-hidden>
      {/* ประกายดาวตามหลัง */}
      {[
        [-26, 70, 0],
        [-14, 52, 0.4],
        [-4, 84, 0.8],
        [-20, 92, 1.1],
      ].map(([x, y, d], i) => (
        <text key={i} x={x} y={y} fontSize={i % 2 ? 10 : 14} fill="#fff6c2" className="sv-tw" style={{ animationDelay: `${d}s` }}>
          ✦
        </text>
      ))}

      {/* สายบังเหียน */}
      <path d="M110 66 Q138 72 166 56 M186 60 Q222 68 254 54" stroke="#6b4426" strokeWidth={1.6} fill="none" />

      <Deer x={150} delay={0.18} />
      <Deer x={240} delay={0} lead />

      <g className="sv-sway">
        {/* ถุงของขวัญ */}
        <ellipse cx={26} cy={52} rx={18} ry={16} fill="#3f8a5a" />
        <path d="M20 37 Q26 30 32 37" stroke="#f2c23a" strokeWidth={3} fill="none" strokeLinecap="round" />
        <rect x={34} y={40} width={12} height={12} rx={2} fill="#6fa8e8" transform="rotate(-12 40 46)" />

        {/* ซานต้า */}
        <circle cx={60} cy={53} r={17} fill="#d63a3a" />
        <g className="sv-bob" style={{ animationDuration: "0.9s" }}>
          <circle cx={61} cy={31} r={10} fill="#f6cfb0" />
          <ellipse cx={61} cy={40} rx={11.5} ry={9} fill="#ffffff" />
          <ellipse cx={61} cy={35.5} rx={5} ry={2.2} fill="#f2f2f2" />
          <circle cx={57.5} cy={29.5} r={1.4} fill="#2b2a35" />
          <circle cx={64.5} cy={29.5} r={1.4} fill="#2b2a35" />
          <circle cx={61} cy={33} r={2} fill="#e98a7a" />
          <path d="M50 26 Q55 8 74 13 L71 24 Z" fill="#d63a3a" />
          <rect x={49} y={22.5} width={24} height={6} rx={3} fill="#ffffff" />
          <circle cx={74} cy={13} r={4} fill="#ffffff" />
        </g>
        {/* แขนโบก */}
        <g transform="translate(70 46)">
          <g className="sv-wave">
            <rect x={0} y={-3.5} width={17} height={7} rx={3.5} fill="#d63a3a" />
            <circle cx={18} cy={0} r={4.6} fill="#2f6b3a" />
          </g>
        </g>

        {/* ตัวเลื่อน */}
        <path
          d="M6 56 Q2 82 24 85 L96 85 Q113 85 117 64 L108 64 Q105 74 94 74 L40 74 Q30 70 30 56 Z"
          fill="#c8323f"
          stroke="#8e1f2a"
          strokeWidth={2}
        />
        <path d="M30 58 Q32 71 42 72 L94 72 Q103 72 106 64" stroke="#f2c23a" strokeWidth={2.4} fill="none" />
        <path d="M34 85 L34 96 M88 85 L88 96" stroke="#b8891c" strokeWidth={3} />
        <path d="M2 92 Q4 97 12 97 L100 97 Q116 97 121 84" stroke="#f2c23a" strokeWidth={4.2} fill="none" strokeLinecap="round" />
      </g>
    </svg>
  );
}
