"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";

export const ZOOM_MIN = 1;
export const ZOOM_MAX = 2.6;
const clamp = (z: number) => Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, z));
/** หยุดหมุน/บีบนานเท่านี้ค่อยขยาย layout จริง (ms) */
const SETTLE_MS = 280;

/**
 * ซูม/เลื่อนลานแบบแผนที่ บนกล่อง scroll (box) ที่มีเนื้อหา (content) กว้าง/สูงเป็นสัดส่วนกับ zoom
 *
 * ทำ 2 จังหวะเพื่อไม่ให้ฉาก 3D กะพริบ/ยืด:
 *  1) ระหว่างหมุนล้อ/บีบ → ขยายด้วย CSS transform บน GPU อย่างเดียว (ไม่แตะ layout, ผืนผ้าใบ WebGL ไม่ถูก resize)
 *  2) หยุดมือแล้ว → ขยาย layout จริงครั้งเดียว (ภาพคม) แล้วเลื่อน scroll ให้จุดเดิมยังอยู่ใต้เมาส์
 */
export function useWorldZoom(boxRef: RefObject<HTMLDivElement | null>, contentRef: RefObject<HTMLDivElement | null>) {
  /** zoom ของ layout จริง (commit แล้ว) */
  const [zoom, setZoom] = useState(1);
  const zoomRef = useRef(1);
  /** zoom ที่ตาเห็นตอนนี้ (layout × transform) */
  const live = useRef(1);
  const [liveLabel, setLiveLabel] = useState(1);
  /** จุดยึดของท่าทางซูมปัจจุบัน: พิกัดใน content (px ที่ zoom ปัจจุบัน) + ตำแหน่งบนจอ */
  const gesture = useRef<{ ox: number; oy: number; fx: number; fy: number } | null>(null);
  const settleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const anchor = useRef<{ cx: number; cy: number; fx: number; fy: number } | null>(null);

  const commit = useCallback(() => {
    const el = contentRef.current;
    const g = gesture.current;
    gesture.current = null;
    if (!el || !g) return;
    el.style.transition = "none";
    const z = zoomRef.current;
    const nz = live.current;
    if (Math.abs(nz - z) < 1e-4) {
      el.style.transform = "";
      return;
    }
    anchor.current = { cx: g.ox / z, cy: g.oy / z, fx: g.fx, fy: g.fy };
    zoomRef.current = nz;
    setZoom(nz);
  }, [contentRef]);

  const zoomAt = useCallback(
    (next: number, fx?: number, fy?: number, animate = false) => {
      const box = boxRef.current;
      const el = contentRef.current;
      if (!box || !el) return;
      const nz = clamp(next);
      if (Math.abs(nz - live.current) < 1e-4 && !gesture.current) return;
      const px = fx ?? box.clientWidth / 2;
      const py = fy ?? box.clientHeight / 2;
      if (!gesture.current) gesture.current = { ox: box.scrollLeft + px, oy: box.scrollTop + py, fx: px, fy: py };
      live.current = nz;
      setLiveLabel(nz);
      const g = gesture.current;
      el.style.transition = animate ? "transform 220ms cubic-bezier(.2,.7,.3,1)" : "none";
      el.style.transformOrigin = `${g.ox}px ${g.oy}px`;
      el.style.transform = `scale(${nz / zoomRef.current})`;
      if (settleTimer.current) clearTimeout(settleTimer.current);
      settleTimer.current = setTimeout(commit, animate ? 240 : SETTLE_MS);
    },
    [boxRef, contentRef, commit],
  );

  // layout ขยายแล้ว: ล้าง transform + เลื่อนให้จุดเดิมยังอยู่ใต้เมาส์/นิ้ว (ก่อนเบราว์เซอร์วาด → ไม่กระโดด)
  useLayoutEffect(() => {
    const box = boxRef.current;
    const el = contentRef.current;
    const a = anchor.current;
    if (el) el.style.transform = "";
    if (!box || !a) return;
    anchor.current = null;
    box.scrollLeft = a.cx * zoom - a.fx;
    box.scrollTop = a.cy * zoom - a.fy;
  }, [zoom, boxRef, contentRef]);

  useEffect(() => () => {
    if (settleTimer.current) clearTimeout(settleTimer.current);
  }, []);

  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const local = (x: number, y: number) => {
      const r = box.getBoundingClientRect();
      return [x - r.left, y - r.top] as const;
    };

    // ---- ล้อเมาส์ / บีบทัชแพด (ctrl+wheel) ----
    const onWheel = (e: WheelEvent) => {
      if (e.shiftKey) return; // shift+ล้อ = เลื่อนซ้ายขวาตามปกติ
      e.preventDefault();
      const unit = e.deltaMode === 1 ? 16 : 1;
      const k = e.ctrlKey ? 0.01 : 0.0012;
      // จำกัดต่อครั้ง กันล้อเมาส์บางรุ่นส่ง delta ใหญ่จนซูมพรวด
      const step = Math.max(-0.25, Math.min(0.25, -e.deltaY * unit * k));
      const [fx, fy] = local(e.clientX, e.clientY);
      zoomAt(live.current * Math.exp(step), fx, fy);
    };

    // ---- ลากเมาส์เพื่อเลื่อน (คลิกปกติยังกดตุ๊กตาได้) ----
    let drag: { x: number; y: number; sl: number; st: number; moved: boolean } | null = null;
    let swallowClick = false;
    const onDown = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || e.button !== 0) return;
      drag = { x: e.clientX, y: e.clientY, sl: box.scrollLeft, st: box.scrollTop, moved: false };
    };
    const onMove = (e: PointerEvent) => {
      if (!drag) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) < 6) return;
      if (!drag.moved) box.classList.add("is-panning");
      drag.moved = true;
      box.scrollLeft = drag.sl - dx;
      box.scrollTop = drag.st - dy;
    };
    const onUp = () => {
      if (drag?.moved) {
        swallowClick = true;
        setTimeout(() => (swallowClick = false), 0);
      }
      box.classList.remove("is-panning");
      drag = null;
    };
    const onClickCapture = (e: MouseEvent) => {
      if (!swallowClick) return;
      e.stopPropagation();
      e.preventDefault();
      swallowClick = false;
    };

    // ---- บีบสองนิ้ว (มือถือ) ----
    let pinch: { d0: number; z0: number } | null = null;
    const dist = (t: TouchList) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 2) pinch = { d0: dist(e.touches), z0: live.current };
    };
    const onTouchMove = (e: TouchEvent) => {
      if (!pinch || e.touches.length !== 2) return;
      e.preventDefault();
      const [fx, fy] = local((e.touches[0].clientX + e.touches[1].clientX) / 2, (e.touches[0].clientY + e.touches[1].clientY) / 2);
      zoomAt((pinch.z0 * dist(e.touches)) / pinch.d0, fx, fy);
    };
    const onTouchEnd = (e: TouchEvent) => {
      if (e.touches.length < 2) pinch = null;
    };

    box.addEventListener("wheel", onWheel, { passive: false });
    box.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    box.addEventListener("click", onClickCapture, true);
    box.addEventListener("touchstart", onTouchStart, { passive: true });
    box.addEventListener("touchmove", onTouchMove, { passive: false });
    box.addEventListener("touchend", onTouchEnd);
    return () => {
      box.removeEventListener("wheel", onWheel);
      box.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      box.removeEventListener("click", onClickCapture, true);
      box.removeEventListener("touchstart", onTouchStart);
      box.removeEventListener("touchmove", onTouchMove);
      box.removeEventListener("touchend", onTouchEnd);
    };
  }, [boxRef, zoomAt]);

  return {
    /** zoom ของ layout (ใช้คำนวณขนาด) */
    zoom,
    /** zoom ที่เห็นตอนนี้ (ใช้แสดง %) */
    liveZoom: liveLabel,
    zoomRef,
    zoomAt,
    zoomIn: () => zoomAt(live.current * 1.4, undefined, undefined, true),
    zoomOut: () => zoomAt(live.current / 1.4, undefined, undefined, true),
    reset: () => zoomAt(1, undefined, undefined, true),
  };
}
