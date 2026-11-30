"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";

export const ZOOM_MIN = 1;
export const ZOOM_MAX = 2.6;
const clamp = (z: number) => Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, z));

/**
 * ซูม/เลื่อนลานแบบแผนที่ บนกล่อง scroll (box)
 * - เนื้อหาข้างในต้องกว้าง/สูงเป็นสัดส่วนกับ zoom (ขยาย layout จริง ไม่ใช่ CSS scale → ภาพคม)
 * - ล้อเมาส์ / บีบทัชแพด = ซูมรอบตำแหน่งเมาส์, บีบสองนิ้วบนมือถือ = ซูม, ลากเมาส์ = เลื่อน
 */
export function useWorldZoom(boxRef: RefObject<HTMLDivElement | null>) {
  const [zoom, setZoom] = useState(1);
  const zoomRef = useRef(1);
  zoomRef.current = zoom;
  /** จุดที่ต้องคงไว้ใต้เมาส์หลังซูม (พิกัดเนื้อหาที่ zoom=1) */
  const anchor = useRef<{ cx: number; cy: number; fx: number; fy: number } | null>(null);

  const zoomAt = useCallback(
    (next: number, fx?: number, fy?: number) => {
      const box = boxRef.current;
      const z = zoomRef.current;
      const nz = clamp(next);
      if (!box || Math.abs(nz - z) < 1e-4) return;
      const px = fx ?? box.clientWidth / 2;
      const py = fy ?? box.clientHeight / 2;
      anchor.current = { cx: (box.scrollLeft + px) / z, cy: (box.scrollTop + py) / z, fx: px, fy: py };
      zoomRef.current = nz;
      setZoom(nz);
    },
    [boxRef],
  );

  // หลัง layout ขยายแล้ว เลื่อนให้จุดเดิมยังอยู่ใต้เมาส์/นิ้ว
  useLayoutEffect(() => {
    const box = boxRef.current;
    const a = anchor.current;
    if (!box || !a) return;
    anchor.current = null;
    box.scrollLeft = a.cx * zoom - a.fx;
    box.scrollTop = a.cy * zoom - a.fy;
  }, [zoom, boxRef]);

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
      const k = e.ctrlKey ? 0.01 : 0.0016;
      const [fx, fy] = local(e.clientX, e.clientY);
      zoomAt(zoomRef.current * Math.exp(-e.deltaY * unit * k), fx, fy);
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
      if (e.touches.length === 2) pinch = { d0: dist(e.touches), z0: zoomRef.current };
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
    zoom,
    zoomRef,
    zoomAt,
    zoomIn: () => zoomAt(zoomRef.current * 1.35),
    zoomOut: () => zoomAt(zoomRef.current / 1.35),
    reset: () => zoomAt(1),
  };
}
