"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronLeft, ChevronRight, Heart, MapPin, Search, Snowflake, X, ZoomIn, ZoomOut } from "lucide-react";
import type { PublicSnowman } from "@/lib/types";
import { damageState } from "./SnowmanSprite";

/**
 * อัลบั้มตุ๊กตาหิมะ + หน้าดูใกล้ๆ (Showcase)
 * - อัลบั้ม: ตารางรวมทุกตัว ค้นหา/กรองแผนก/ของฉัน/เรียงลำดับ
 * - ดูใกล้ๆ: รูปใหญ่บนแท่นหิมะ แตะเพื่อซูม ปัด/ลูกศร ←→ เพื่อดูตัวถัดไป
 */

type Sort = "new" | "likes" | "name";

interface Props {
  snowmen: PublicSnowman[];
  top3Ids: string[];
  /** เปิดหน้าดูใกล้ๆ ของตัวนี้ทันที (null = เปิดที่อัลบั้ม) */
  startId: string | null;
  onClose: () => void;
  /** เปิดการ์ดของตัวนี้ (ไลก์ / ปาหิมะ / กู้ชีพ) */
  onOpenCard: (id: string) => void;
  /** เลื่อนกล้องไปหาตัวนี้ที่ลาน */
  onGoTo: (id: string) => void;
}

const byNew = (a: PublicSnowman, b: PublicSnowman) => b.created_at.localeCompare(a.created_at);

export default function SnowmanGallery({ snowmen, top3Ids, startId, onClose, onOpenCard, onGoTo }: Props) {
  const [query, setQuery] = useState("");
  const [dept, setDept] = useState("ทั้งหมด");
  const [onlyMine, setOnlyMine] = useState(false);
  const [sort, setSort] = useState<Sort>("new");
  /** รายการที่ใช้เลื่อนดูในหน้าดูใกล้ๆ (ล็อกไว้ตอนเปิด ไม่เปลี่ยนตามการ poll) */
  const [viewer, setViewer] = useState<{ ids: string[]; index: number } | null>(() =>
    startId ? { ids: [...snowmen].sort(byNew).map((s) => s.id), index: [...snowmen].sort(byNew).findIndex((s) => s.id === startId) } : null,
  );

  const depts = useMemo(() => ["ทั้งหมด", ...Array.from(new Set(snowmen.map((s) => s.department))).sort()], [snowmen]);
  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    const out = snowmen.filter(
      (s) =>
        (!onlyMine || s.is_mine) &&
        (dept === "ทั้งหมด" || s.department === dept) &&
        (!q || [s.snowman_name, s.owner_name, s.department, s.wish_message].some((v) => v.toLowerCase().includes(q))),
    );
    if (sort === "new") out.sort(byNew);
    else if (sort === "likes") out.sort((a, b) => b.likes_count - a.likes_count || byNew(a, b));
    else out.sort((a, b) => a.snowman_name.localeCompare(b.snowman_name, "th"));
    return out;
  }, [snowmen, query, dept, onlyMine, sort]);

  const rankOf = (id: string) => {
    const i = top3Ids.indexOf(id);
    return i < 0 ? null : i + 1;
  };

  // Esc ปิด (ถ้าอยู่หน้าดูใกล้ๆ และเปิดมาจากอัลบั้ม → กลับไปอัลบั้ม)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (viewer && !startId) setViewer(null);
      else onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [viewer, startId, onClose]);

  return (
    <motion.div
      className="fixed inset-0 z-[72] flex items-center justify-center bg-[#0b1430]/75 p-2 backdrop-blur-sm sm:p-4"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
    >
      <AnimatePresence mode="wait">
        {viewer ? (
          <Showcase
            key="viewer"
            snowmen={snowmen}
            ids={viewer.ids}
            index={viewer.index}
            rankOf={rankOf}
            onIndex={(index) => setViewer((v) => (v ? { ...v, index } : v))}
            onBack={startId ? onClose : () => setViewer(null)}
            backLabel={startId ? "ปิด" : "กลับไปอัลบั้ม"}
            onOpenCard={onOpenCard}
            onGoTo={onGoTo}
          />
        ) : (
          <motion.div
            key="grid"
            initial={{ y: 24, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 24, opacity: 0 }}
            className="frost flex max-h-full w-full max-w-5xl flex-col overflow-hidden rounded-3xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex flex-wrap items-center gap-2 border-b border-white/50 px-4 py-3 sm:px-5">
              <h2 className="mr-auto font-display text-xl text-[var(--ink)]">
                🖼️ อัลบั้มตุ๊กตาหิมะ <span className="text-base text-slate-500">({list.length})</span>
              </h2>
              <button onClick={onClose} className="rounded-full p-1.5 text-slate-600 hover:bg-white/70" aria-label="ปิด">
                <X size={20} />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 px-4 pt-3 sm:px-5">
              <label className="relative min-w-40 flex-1">
                <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  className="field w-full pl-8"
                  placeholder="ค้นหาชื่อตุ๊กตา / ชื่อคน / คำอธิษฐาน"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </label>
              <select className="field" style={{ width: "auto" }} value={dept} onChange={(e) => setDept(e.target.value)} aria-label="แผนก">
                {depts.map((d) => (
                  <option key={d}>{d}</option>
                ))}
              </select>
              <select className="field" style={{ width: "auto" }} value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="เรียงลำดับ">
                <option value="new">ล่าสุด</option>
                <option value="likes">ไลก์มากสุด</option>
                <option value="name">ชื่อ ก-ฮ</option>
              </select>
              <button
                onClick={() => setOnlyMine((v) => !v)}
                className={`rounded-xl px-3 py-2 text-sm font-semibold transition ${
                  onlyMine ? "bg-[var(--berry)] text-white" : "bg-white/80 text-slate-700 hover:bg-white"
                }`}
              >
                ⭐ ของฉัน
              </button>
            </div>

            <div className="grid flex-1 grid-cols-3 gap-2.5 overflow-y-auto p-4 sm:grid-cols-4 sm:p-5 md:grid-cols-6">
              {list.map((s, i) => {
                const st = damageState(s);
                const rank = rankOf(s.id);
                return (
                  <button
                    key={s.id}
                    onClick={() => setViewer({ ids: list.map((x) => x.id), index: i })}
                    className="group flex flex-col overflow-hidden rounded-2xl bg-white/80 text-left shadow-sm transition hover:-translate-y-0.5 hover:bg-white hover:shadow-md"
                  >
                    <div className="relative aspect-[5/6] bg-gradient-to-b from-sky-100 via-white to-sky-50">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={s.image_url}
                        alt={s.snowman_name}
                        loading="lazy"
                        className="h-full w-full object-contain p-1 transition group-hover:scale-105"
                        style={st === "melted" ? { filter: "saturate(.5) opacity(.55)" } : undefined}
                      />
                      {rank && <span className="absolute left-1.5 top-1 text-lg">{["👑", "🥈", "🥉"][rank - 1]}</span>}
                      {s.is_mine && <span className="absolute right-1.5 top-1 text-sm">⭐</span>}
                      {st === "melted" && (
                        <span className="absolute inset-x-1 bottom-1 rounded-md bg-sky-900/70 py-0.5 text-center text-[10px] font-semibold text-white">
                          💧 ละลายแล้ว
                        </span>
                      )}
                    </div>
                    <div className="px-2 py-1.5">
                      <p className="truncate text-xs font-bold text-[var(--ink)]">{s.snowman_name}</p>
                      <p className="flex items-center justify-between gap-1 text-[10px] text-slate-500">
                        <span className="truncate">{s.owner_name}</span>
                        <span className="flex shrink-0 items-center gap-0.5 text-rose-500">
                          <Heart size={10} fill="currentColor" />
                          {s.likes_count}
                        </span>
                      </p>
                    </div>
                  </button>
                );
              })}
              {list.length === 0 && (
                <p className="col-span-full py-10 text-center text-sm text-slate-500">ไม่พบตุ๊กตาที่ตรงกับการค้นหา ☃️</p>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

/* ------------------------------------------------------------------ */

function Showcase({
  snowmen,
  ids,
  index,
  rankOf,
  onIndex,
  onBack,
  backLabel,
  onOpenCard,
  onGoTo,
}: {
  snowmen: PublicSnowman[];
  ids: string[];
  index: number;
  rankOf: (id: string) => number | null;
  onIndex: (i: number) => void;
  onBack: () => void;
  backLabel: string;
  onOpenCard: (id: string) => void;
  onGoTo: (id: string) => void;
}) {
  const byId = useMemo(() => new Map(snowmen.map((s) => [s.id, s])), [snowmen]);
  const items = ids.map((id) => byId.get(id)).filter((s): s is PublicSnowman => !!s);
  const i = Math.min(Math.max(0, index), Math.max(0, items.length - 1));
  const s = items[i];
  const [dir, setDir] = useState(0);
  const [zoom, setZoom] = useState<{ on: boolean; ox: number; oy: number }>({ on: false, ox: 50, oy: 50 });
  const stripRef = useRef<HTMLDivElement>(null);

  const go = (d: number) => {
    if (items.length < 2) return;
    setDir(d);
    setZoom({ on: false, ox: 50, oy: 50 });
    onIndex((i + d + items.length) % items.length);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // เลื่อนแถบรูปย่อให้ตัวปัจจุบันอยู่กลาง
  useEffect(() => {
    const el = stripRef.current?.querySelector<HTMLElement>(`[data-i="${i}"]`);
    el?.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
  }, [i]);

  if (!s) return null;
  const st = damageState(s);
  const rank = rankOf(s.id);
  const hpPct = Math.max(0, Math.min(100, (s.hp / s.max_hp) * 100));
  const imgTransform = st === "melted" ? "scaleY(0.18)" : st === "hurt" ? "skewX(-8deg) scaleY(.88)" : undefined;

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.97 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.97 }}
      className="relative flex h-full max-h-[860px] w-full max-w-5xl flex-col overflow-hidden rounded-3xl text-white shadow-2xl"
      style={{
        background:
          "radial-gradient(ellipse 55% 45% at 50% 30%, rgba(255,226,170,0.28), transparent 70%), radial-gradient(ellipse at 50% 120%, #3b4a8f 0%, #1a2350 55%, #0d1431 100%)",
      }}
      onClick={(e) => e.stopPropagation()}
    >
      {/* หิมะโปรยเบาๆ */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {Array.from({ length: 26 }, (_, k) => (
          <span
            key={k}
            className="absolute rounded-full bg-white/70"
            style={{
              left: `${(k * 37) % 100}%`,
              top: `${(k * 53) % 100}%`,
              width: 2 + (k % 3),
              height: 2 + (k % 3),
              opacity: 0.25 + (k % 4) * 0.12,
              filter: "blur(.5px)",
            }}
          />
        ))}
      </div>

      {/* แถบบน */}
      <div className="relative z-10 flex items-center gap-2 px-4 py-3">
        <button onClick={onBack} className="rounded-full bg-white/15 px-3 py-1.5 text-sm font-medium hover:bg-white/25">
          {backLabel === "ปิด" ? <X size={16} className="inline" /> : <ChevronLeft size={16} className="-mt-0.5 inline" />} {backLabel}
        </button>
        <span className="ml-auto rounded-full bg-white/15 px-3 py-1 text-sm tabular-nums">
          {i + 1} / {items.length}
        </span>
      </div>

      <div className="relative z-10 flex min-h-0 flex-1 flex-col items-center gap-4 px-4 md:flex-row md:items-stretch md:gap-8 md:px-10">
        {/* ---- เวทีโชว์ตัว ---- */}
        <div className="relative flex min-h-0 w-full flex-1 items-end justify-center md:w-auto">
          <button
            onClick={() => go(-1)}
            className="absolute left-0 top-1/2 z-20 -translate-y-1/2 rounded-full bg-white/15 p-2.5 hover:bg-white/30 disabled:opacity-30"
            disabled={items.length < 2}
            aria-label="ตัวก่อนหน้า"
          >
            <ChevronLeft size={22} />
          </button>
          <button
            onClick={() => go(1)}
            className="absolute right-0 top-1/2 z-20 -translate-y-1/2 rounded-full bg-white/15 p-2.5 hover:bg-white/30 disabled:opacity-30"
            disabled={items.length < 2}
            aria-label="ตัวถัดไป"
          >
            <ChevronRight size={22} />
          </button>

          <div className="relative flex h-full max-h-[560px] w-full max-w-[460px] flex-col items-center justify-end pb-6">
            {/* แท่นหิมะ + เงาฟุ้ง */}
            <div
              className="absolute bottom-2 left-1/2 h-16 w-[78%] -translate-x-1/2 rounded-[50%]"
              style={{ background: "radial-gradient(ellipse at 50% 40%, #ffffff 0%, #e3ecfb 55%, #b9c8ec 80%, rgba(185,200,236,0) 100%)", boxShadow: "0 18px 40px rgba(5,10,40,.55)" }}
            />
            <AnimatePresence mode="popLayout" custom={dir}>
              <motion.div
                key={s.id}
                custom={dir}
                initial={{ x: dir * 120, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                exit={{ x: -dir * 120, opacity: 0 }}
                transition={{ type: "spring", stiffness: 260, damping: 28 }}
                drag={zoom.on ? false : "x"}
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={0.35}
                onDragEnd={(_, info) => {
                  if (info.offset.x < -70) go(1);
                  else if (info.offset.x > 70) go(-1);
                }}
                className="relative z-10 flex h-full w-full items-end justify-center overflow-hidden"
              >
                <motion.div
                  animate={st === "ok" && !zoom.on ? { y: [0, -6, 0] } : { y: 0 }}
                  transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut" }}
                  className="relative h-full w-full"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={s.image_url}
                    alt={s.snowman_name}
                    draggable={false}
                    onClick={(e) => {
                      if (st === "melted") return;
                      const r = e.currentTarget.getBoundingClientRect();
                      setZoom((z) =>
                        z.on
                          ? { on: false, ox: 50, oy: 50 }
                          : { on: true, ox: ((e.clientX - r.left) / r.width) * 100, oy: ((e.clientY - r.top) / r.height) * 100 },
                      );
                    }}
                    className="h-full w-full select-none object-contain object-bottom transition-transform duration-300 drop-shadow-[0_10px_18px_rgba(10,20,60,.45)]"
                    style={{
                      transform: zoom.on ? "scale(1.9)" : imgTransform,
                      transformOrigin: zoom.on ? `${zoom.ox}% ${zoom.oy}%` : "50% 100%",
                      cursor: st === "melted" ? "default" : zoom.on ? "zoom-out" : "zoom-in",
                      filter: st === "melted" ? "saturate(.6)" : undefined,
                    }}
                  />
                  {st === "melted" && (
                    <div className="absolute bottom-[18%] left-1/2 flex -translate-x-1/2 flex-col items-center">
                      <div className="whitespace-nowrap rounded-md border-2 border-[#7a4a26] bg-[#f8e7c4] px-2 py-1 text-xs font-bold text-[#5a2e12] shadow">
                        ถล่มยับโดย: {s.last_attacker_name ?? "?"}
                      </div>
                      <div className="h-8 w-1.5 bg-[#7a4a26]" />
                    </div>
                  )}
                </motion.div>
              </motion.div>
            </AnimatePresence>
            {rank && (
              <span className="absolute left-4 top-2 z-20 text-4xl drop-shadow">{["👑", "🥈", "🥉"][rank - 1]}</span>
            )}
            {st !== "melted" && (
              <button
                onClick={() => setZoom((z) => (z.on ? { on: false, ox: 50, oy: 50 } : { on: true, ox: 50, oy: 35 }))}
                className="absolute bottom-3 right-3 z-20 flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-1.5 text-xs font-medium hover:bg-white/30"
              >
                {zoom.on ? <ZoomOut size={14} /> : <ZoomIn size={14} />} {zoom.on ? "ย่อ" : "ซูม"}
              </button>
            )}
          </div>
        </div>

        {/* ---- ข้อมูล ---- */}
        <div className="flex w-full max-w-md shrink-0 flex-col gap-3 pb-2 md:w-80 md:justify-center">
          <div>
            <h3 className="font-display text-2xl leading-tight sm:text-3xl">{s.snowman_name}</h3>
            <p className="text-sm text-white/75">
              โดย <b className="text-white">{s.owner_name}</b> · {s.department}
              {s.is_mine && <span className="ml-1 text-amber-300">⭐ ของฉัน</span>}
            </p>
          </div>
          <div className="relative rounded-2xl bg-white px-4 py-3 text-[var(--ink)] shadow-lg">
            <span className="absolute -top-2 left-6 h-4 w-4 rotate-45 bg-white" />
            <p className="text-xs font-semibold text-slate-500">
              <Snowflake size={12} className="-mt-0.5 inline" /> คำอธิษฐาน
            </p>
            <p className="mt-0.5 text-base leading-snug">“{s.wish_message}”</p>
          </div>
          <div className="flex items-center gap-3 text-sm">
            <span className="flex items-center gap-1 rounded-full bg-white/15 px-3 py-1">
              <Heart size={14} className="text-rose-300" fill="currentColor" /> {s.likes_count}
            </span>
            <div className="flex-1">
              <div className="flex justify-between text-[11px] text-white/70">
                <span>HP</span>
                <span>
                  {s.hp}/{s.max_hp}
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-white/20">
                <div
                  className="h-full rounded-full"
                  style={{ width: `${hpPct}%`, background: hpPct > 50 ? "#3ee07f" : hpPct > 25 ? "#ffd447" : "#ff4d5e" }}
                />
              </div>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => onOpenCard(s.id)}
              className="rounded-2xl bg-[var(--berry)] px-3 py-2.5 font-display text-sm shadow-lg hover:brightness-110"
            >
              ❤️ ไลก์ / ❄️ ปาหิมะ
            </button>
            <button
              onClick={() => onGoTo(s.id)}
              className="flex items-center justify-center gap-1 rounded-2xl bg-white/15 px-3 py-2.5 text-sm font-medium hover:bg-white/25"
            >
              <MapPin size={15} /> ดูที่ลาน
            </button>
          </div>
        </div>
      </div>

      {/* แถบรูปย่อ */}
      {items.length > 1 && (
        <div ref={stripRef} className="relative z-10 flex gap-1.5 overflow-x-auto px-4 pb-3 pt-1 [scrollbar-width:thin]">
          {items.map((x, k) => (
            <button
              key={x.id}
              data-i={k}
              onClick={() => {
                setDir(k > i ? 1 : -1);
                setZoom({ on: false, ox: 50, oy: 50 });
                onIndex(k);
              }}
              className={`h-14 w-12 shrink-0 overflow-hidden rounded-lg transition ${
                k === i ? "bg-white/40 ring-2 ring-white" : "bg-white/10 opacity-70 hover:opacity-100"
              }`}
              aria-label={x.snowman_name}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={x.image_url} alt="" loading="lazy" className="h-full w-full object-contain" />
            </button>
          ))}
        </div>
      )}
    </motion.div>
  );
}
