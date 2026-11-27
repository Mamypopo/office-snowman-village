"use client";

import { useMemo } from "react";

/** แถบข่าววิ่งของซานต้า (ด้านล่างจอ) */
export default function Ticker({ items }: { items: string[] }) {
  const list = items.length ? items : ["🎄 ยินดีต้อนรับสู่หมู่บ้านตุ๊กตาหิมะหน้าบริษัท! ปั้นตุ๊กตาของคุณแล้วมาร่วมสงครามหิมะกัน"];
  const text = list.join("     ❄     ");
  // ความเร็วคงที่ตามความยาวข้อความ
  const duration = useMemo(() => Math.max(25, text.length * 0.22), [text]);

  return (
    <div className="fixed inset-x-0 bottom-0 z-[60] flex h-11 items-center overflow-hidden border-t-2 border-[var(--gold)] bg-[var(--berry)] text-white shadow-[0_-6px_20px_rgba(0,0,0,.25)]">
      <div className="z-10 flex h-full shrink-0 items-center gap-1.5 bg-[#a81f33] px-3 font-display text-sm">
        🎅 <span className="hidden sm:inline">ข่าวด่วนจากซานต้า</span>
      </div>
      <div className="relative h-full flex-1 overflow-hidden">
        <div
          key={text}
          className="ticker-run absolute top-0 flex h-full items-center whitespace-nowrap text-sm font-medium"
          style={{ animationDuration: `${duration}s` }}
        >
          {text}
        </div>
      </div>
    </div>
  );
}
