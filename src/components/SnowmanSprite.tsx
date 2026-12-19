"use client";

import type { PublicSnowman } from "@/lib/types";
import DamagedSnowman, { damageState } from "./DamagedSnowman";

export { damageState };

export interface HitFx {
  key: number;
  text: string;
  /** โดนโจมตีจริง (เศษหิมะกระเด็น) */
  impact?: boolean;
}

interface Props {
  s: PublicSnowman;
  width: number;
  onClick: () => void;
  highlighted?: boolean;
  hit?: HitFx;
  dome?: boolean;
  showLabel?: boolean;
  /** ผู้ปราบไอเนส (แรงสุดของบอสวันนี้) */
  champion?: boolean;
}

export default function SnowmanSprite({ s, width, onClick, highlighted, hit, dome, showLabel = true, champion }: Props) {
  const height = width * 1.2;
  const state = damageState(s);
  const hpPct = Math.max(0, Math.min(100, (s.hp / s.max_hp) * 100));

  return (
    <button
      type="button"
      data-snowman-id={s.id}
      onClick={onClick}
      className="group relative block focus:outline-none"
      style={{ width, height }}
      aria-label={`${s.snowman_name} ของ ${s.owner_name}`}
    >
      {/* เงาที่พื้น (ซากตุ๊กตามีแอ่งน้ำของตัวเองใน DamagedSnowman) */}
      {state === "melted" ? (
        <div className="snow-shadow absolute left-1/2 -translate-x-1/2" style={{ bottom: -width * 0.12, width: width * 1.4, height: width * 0.36 }} />
      ) : (
        <div className="snow-shadow absolute left-1/2 -translate-x-1/2" style={{ bottom: -width * 0.07, width: width * 1.05, height: width * 0.26 }} />
      )}

      <div
        key={hit?.key}
        className={`absolute inset-0 ${state === "ok" ? "wobble" : ""} ${hit ? "hit-shake" : ""}`}
        style={{ transformOrigin: "50% 100%" }}
      >
        <DamagedSnowman
          s={s}
          lazy
          impactKey={hit?.impact ? hit.key : undefined}
          artClassName="transition-transform duration-700 group-hover:-translate-y-1"
        />
        {state === "hurt" && (
          <>
            <span className="drip" style={{ left: "32%", animationDelay: "0s" }} />
            <span className="drip" style={{ left: "58%", animationDelay: ".7s" }} />
            <span className="drip" style={{ left: "45%", animationDelay: "1.3s" }} />
          </>
        )}
      </div>

      {/* กองหิมะนุ่มๆ พอกโคนตุ๊กตา ให้ดูยืนจมอยู่ในหิมะ */}
      {state !== "melted" && (
        <div className="snow-drift pointer-events-none absolute left-1/2 -translate-x-1/2" style={{ bottom: -width * 0.05, width: width * 0.72, height: width * 0.16 }} />
      )}

      {dome && state !== "melted" && <div className="glass-dome pointer-events-none absolute -inset-x-[12%] -top-[8%] bottom-0" />}
      {s.shields > 0 && state !== "melted" && (
        <span className="absolute -right-1 top-1/3 flex items-center text-lg drop-shadow" title={`โล่น้ำแข็ง ${s.shields} ชั้น`}>
          🛡️
          {s.shields > 1 && <span className="rounded-full bg-sky-600 px-1 text-[10px] font-bold leading-4 text-white">×{s.shields}</span>}
        </span>
      )}

      {champion && (
        <span className="absolute -left-1 top-1/4 text-xl drop-shadow" title="ผู้ปราบไอเนส (แรงสุดของบอสวันนี้)">
          🏅
        </span>
      )}

      {/* ป้ายประจาน */}
      {state === "melted" && (
        <div className="absolute bottom-[18%] left-1/2 flex -translate-x-1/2 flex-col items-center">
          <div className="whitespace-nowrap rounded-md border-2 border-[#7a4a26] bg-[#f8e7c4] px-1.5 py-0.5 text-[10px] font-bold leading-tight text-[#5a2e12] shadow">
            ถล่มยับโดย: {s.last_attacker_name ?? "?"}
          </div>
          <div className="h-5 w-1 bg-[#7a4a26]" />
        </div>
      )}

      {/* HP bar */}
      {state !== "melted" && (hpPct < 100 || s.max_hp > 100) && (
        <div className="absolute -top-2 left-1/2 h-1.5 w-3/4 -translate-x-1/2 overflow-hidden rounded-full bg-slate-900/25">
          <div
            className="h-full rounded-full transition-all duration-500"
            style={{ width: `${hpPct}%`, background: hpPct > 50 ? "#3ee07f" : hpPct > 25 ? "#ffd447" : "#ff4d5e" }}
          />
        </div>
      )}

      {showLabel && (
        <div className="absolute -bottom-5 left-1/2 max-w-[140%] -translate-x-1/2 truncate whitespace-nowrap rounded-full bg-white/85 px-2 py-0.5 text-[10px] font-semibold text-[var(--ink)] shadow-sm">
          {s.is_mine && "⭐ "}
          {s.owner_name}
        </div>
      )}

      {highlighted && <div className="crosshair pointer-events-none absolute -inset-3" />}

      {hit && (
        <span key={`fx${hit.key}`} className="dmg-float pointer-events-none absolute left-1/2 top-0 whitespace-nowrap font-display text-lg text-[var(--berry)] [text-shadow:0_1px_0_#fff,0_0_6px_#fff]">
          {hit.text}
        </span>
      )}
    </button>
  );
}
