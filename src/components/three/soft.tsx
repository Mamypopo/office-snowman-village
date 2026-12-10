"use client";

/**
 * ของใช้ร่วมสำหรับฉาก 3D สไตล์ดินปั้น (Cozy Clay / Miniature Diorama)
 * texture ไล่เฉดนุ่มๆ วาดด้วย canvas ไม่ต้องโหลดไฟล์ภายนอก
 */
import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";

const cache = new Map<string, THREE.Texture>();

function canvasTexture(key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const hit = cache.get(key);
  if (hit) return hit;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  cache.set(key, t);
  return t;
}

/** แสงเรืองกลมๆ (ใช้กับไฟประดับ / ดาว) */
export function glowTexture() {
  return canvasTexture("glow", 64, 64, (g) => {
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, "rgba(255,255,255,1)");
    grad.addColorStop(0.28, "rgba(255,255,255,0.5)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
  });
}

/** เงาฟุ้งวงรีใต้ฐานวัตถุ (สีน้ำเงินอมม่วงเข้ม ไม่ใช่ดำสนิท จะได้ดูนุ่ม) */
export function shadowTexture() {
  return canvasTexture("shadow", 128, 128, (g) => {
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, "rgba(38,42,82,0.75)");
    grad.addColorStop(0.35, "rgba(38,42,82,0.45)");
    grad.addColorStop(0.7, "rgba(38,42,82,0.12)");
    grad.addColorStop(1, "rgba(38,42,82,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
  });
}

/** กระจกหน้าต่าง: กลางคืน = แสงส้มอุ่นไล่เฉดจากกลางออกขอบ / กลางวัน = ฟ้าอ่อนสะท้อนแสง / ดับไฟ = น้ำเงินหม่น */
export function windowTexture(kind: "warm" | "day" | "off") {
  return canvasTexture(`win-${kind}`, 64, 64, (g) => {
    if (kind === "warm") {
      const grad = g.createRadialGradient(32, 38, 2, 32, 34, 44);
      grad.addColorStop(0, "#fff1cf");
      grad.addColorStop(0.35, "#ffcf8a");
      grad.addColorStop(0.75, "#f59a57");
      grad.addColorStop(1, "#c96a45");
      g.fillStyle = grad;
    } else if (kind === "day") {
      const grad = g.createLinearGradient(0, 0, 64, 64);
      grad.addColorStop(0, "#f1f8ff");
      grad.addColorStop(0.45, "#c6dcf3");
      grad.addColorStop(1, "#a8c2e6");
      g.fillStyle = grad;
    } else {
      const grad = g.createLinearGradient(0, 0, 0, 64);
      grad.addColorStop(0, "#4a5288");
      grad.addColorStop(1, "#30365f");
      g.fillStyle = grad;
    }
    g.fillRect(0, 0, 64, 64);
  });
}

/** วงแสงอุ่นตกกระทบพื้น (ส้มนวล ไล่จางออกขอบ) */
export function warmPoolTexture() {
  return canvasTexture("warm-pool", 128, 128, (g) => {
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, "rgba(255,214,150,1)");
    grad.addColorStop(0.3, "rgba(255,180,110,0.6)");
    grad.addColorStop(0.65, "rgba(255,160,90,0.18)");
    grad.addColorStop(1, "rgba(255,150,80,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
  });
}

/** ลายทางแดง-ขาวของแท่งลูกกวาด */
export function candyTexture() {
  const t = canvasTexture("candy", 64, 64, (g) => {
    g.fillStyle = "#fff8f6";
    g.fillRect(0, 0, 64, 64);
    g.fillStyle = "#e85a6c";
    for (let i = -64; i < 128; i += 24) {
      g.beginPath();
      g.moveTo(i, 0);
      g.lineTo(i + 12, 0);
      g.lineTo(i + 12 + 64, 64);
      g.lineTo(i + 64, 64);
      g.closePath();
      g.fill();
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(7, 1);
  return t;
}

/**
 * พื้นหิมะ procedural: สีขาวอมฟ้า (#dce8f8–#f0f6ff) เป็นปื้นนุ่มๆ + เม็ดเกล็ดละเอียด
 * คืน [map, bumpMap] ที่ปูซ้ำได้ (repeat)
 */
export function snowTextures(repeat: number) {
  const key = `snow-${repeat}`;
  const make = (kind: "color" | "bump") =>
    canvasTexture(`${key}-${kind}`, 512, 512, (g) => {
      let seed = 7;
      const rand = () => {
        seed = (seed * 16807) % 2147483647;
        return seed / 2147483647;
      };
      g.fillStyle = kind === "color" ? "#eaf2fd" : "#808080";
      g.fillRect(0, 0, 512, 512);
      // ปื้นนูน-ยุบนุ่มๆ (วาดซ้ำขอบ เพื่อให้ปูต่อกันไม่เห็นรอย)
      for (let i = 0; i < 70; i++) {
        const x = rand() * 512;
        const y = rand() * 512;
        const r = 30 + rand() * 90;
        const light = rand() > 0.5;
        for (const dx of [-512, 0, 512])
          for (const dy of [-512, 0, 512]) {
            const grad = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
            const c =
              kind === "color"
                ? light
                  ? "rgba(244,249,255,0.55)"
                  : "rgba(214,228,247,0.5)"
                : light
                  ? "rgba(200,200,200,0.35)"
                  : "rgba(60,60,60,0.35)";
            grad.addColorStop(0, c);
            grad.addColorStop(1, c.replace(/[\d.]+\)$/, "0)"));
            g.fillStyle = grad;
            g.fillRect(x + dx - r, y + dy - r, r * 2, r * 2);
          }
      }
      // เกล็ดหิมะละเอียด
      for (let i = 0; i < 9000; i++) {
        const x = rand() * 512;
        const y = rand() * 512;
        const v = rand();
        g.fillStyle =
          kind === "color"
            ? v > 0.5
              ? "rgba(255,255,255,0.7)"
              : "rgba(205,220,242,0.55)"
            : v > 0.5
              ? "rgba(255,255,255,0.5)"
              : "rgba(0,0,0,0.35)";
        g.fillRect(x, y, 1 + (v > 0.92 ? 1 : 0), 1 + (v > 0.92 ? 1 : 0));
      }
    });
  const map = make("color");
  const bump = make("bump");
  for (const t of [map, bump]) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat, repeat);
    t.anisotropy = 8;
  }
  bump.colorSpace = THREE.NoColorSpace;
  return { map, bump };
}

/** วางเงาฟุ้งบนพื้น (ราคาถูกกว่าเงาจริง และนุ่มกว่าเสมอ) */
export function SoftShadow({
  position,
  size,
  opacity = 0.5,
}: {
  position: [number, number, number];
  size: [number, number];
  opacity?: number;
}) {
  return (
    <mesh position={[position[0], position[1] + 0.02, position[2]]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={1}>
      <planeGeometry args={size} />
      <meshBasicMaterial map={shadowTexture()} transparent opacity={opacity} depthWrite={false} toneMapped={false} />
    </mesh>
  );
}

/** วัสดุดินปั้น: ด้าน ไม่มีโลหะ */
export const CLAY = { roughness: 0.9, metalness: 0 } as const;

/**
 * อัปเดตเงาแบบเว้นเฟรม: เงาจาก directional light ต้องวาดฉากซ้ำอีกรอบทุกเฟรม
 * ซึ่งหนักสำหรับการ์ดจอออนบอร์ด ส่วนใหญ่ฉากนิ่ง จึงอัปเดตทุก `every` เฟรมพอ (ตาแทบไม่เห็นต่าง)
 */
export function ThrottledShadows({ every = 2 }: { every?: number }) {
  const n = useRef(0);
  const gl = useThree((s) => s.gl);
  useEffect(() => {
    gl.shadowMap.autoUpdate = false;
    gl.shadowMap.needsUpdate = true;
    return () => {
      gl.shadowMap.autoUpdate = true;
    };
  }, [gl]);
  useFrame(() => {
    if (n.current++ % every === 0) gl.shadowMap.needsUpdate = true;
  });
  return null;
}
