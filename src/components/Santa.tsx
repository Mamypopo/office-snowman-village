"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { SANTA_INTERVAL_MS } from "@/lib/constants";
import SantaSleigh from "./SantaSleigh";

const FLIGHT_SEC = 11;

/**
 * ซานต้าขี่เลื่อนบินผ่านยอดตึกทุก 90 วินาที (หรือเมื่อ trigger เปลี่ยน เช่นมีตุ๊กตาใหม่)
 * คลิกโดนทันเพื่อรับไอเทมลับ
 */
export default function Santa({ trigger, onCatch }: { trigger: number; onCatch: () => void }) {
  const [flight, setFlight] = useState(0);
  const [flying, setFlying] = useState(false);
  const [caught, setCaught] = useState(false);
  const lastStart = useRef(0);

  const launch = () => {
    if (Date.now() - lastStart.current < FLIGHT_SEC * 1000) return; // บินอยู่แล้ว
    lastStart.current = Date.now();
    setCaught(false);
    setFlight((f) => f + 1);
    setFlying(true);
  };

  useEffect(() => {
    const first = setTimeout(launch, 6000);
    const id = setInterval(launch, SANTA_INTERVAL_MS);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, []);

  useEffect(() => {
    if (trigger > 0) launch();
  }, [trigger]);

  const ltr = flight % 2 === 1;
  // ใช้หน่วย px ทั้งต้นและปลาย (ถ้าปน px กับ vw แอนิเมชันจะไม่เลื่อน ค้างแล้วจางหาย)
  const vw = typeof window === "undefined" ? 1280 : window.innerWidth;
  const offLeft = -340;
  const offRight = vw + 40;

  return (
    <AnimatePresence>
      {flying && (
        <motion.button
          key={flight}
          type="button"
          aria-label="จับซานต้า!"
          onClick={() => {
            if (caught) return;
            setCaught(true);
            onCatch();
            setTimeout(() => setFlying(false), 700);
          }}
          className="fixed z-[55] cursor-pointer select-none text-5xl drop-shadow-[0_4px_8px_rgba(0,0,0,.35)] sm:text-6xl"
          style={{ top: "calc(64px + 4vh)", left: 0 }}
          initial={{ x: ltr ? offLeft : offRight, y: 0, opacity: 1 }}
          animate={
            caught
              ? { scale: [1, 1.5, 0], rotate: [0, 20, 360], opacity: [1, 1, 0] }
              : { x: ltr ? offRight : offLeft, y: [0, -18, 6, -14, 0, -10, 0] }
          }
          transition={caught ? { duration: 0.7 } : { duration: FLIGHT_SEC, ease: "linear" }}
          onAnimationComplete={() => !caught && setFlying(false)}
          exit={{ opacity: 0, transition: { duration: 0.25 } }}
        >
          {/* SVG หันขวา: บินไปทางซ้ายต้องกลับด้าน */}
          <span className="block" style={{ transform: ltr ? undefined : "scaleX(-1)" }}>
            <SantaSleigh className="block h-auto w-[230px] sm:w-[300px]" />
          </span>
          <span className="absolute -top-3 left-1/2 -translate-x-1/2 animate-bounce whitespace-nowrap text-sm font-display text-white [text-shadow:0_1px_3px_#000]">
            {caught ? "✨" : "คลิกเลย!"}
          </span>
        </motion.button>
      )}
    </AnimatePresence>
  );
}
