"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import * as THREE from "three";
import { CLAY, glowTexture, SoftShadow } from "./soft";
import { DOG_BOSS_EVENT, DOG_RUN_EVENT, dogScreen, type DogBossCue, type DogRunCue } from "@/lib/constants";

/**
 * ของตกแต่งที่มีชีวิตในฉาก สไตล์ดินปั้น
 *  - Person: คนตัวจิ๋วใส่หมวกไหมพรม (ยืนโบกมือ / นั่งเชียร์)
 *  - Grandstand: อัฒจันทร์เชียร์ที่นั่งฝั่งเดียว มีหลังคา ป้ายเชียร์ ธงราว และคนดูทำ "คลื่นเชียร์"
 *  - Dog: หมาดำ (น้องไอเนส) เดินเล่นรอบลาน แวะดมพื้น กระดิกหาง เห่า "โฮ่ง!" ทิ้งรอยเท้าบนหิมะ
 *    และเมื่อได้ DOG_RUN_EVENT จะวิ่งไปยกขาฉี่ใส่ตุ๊กตาเป้าหมาย แล้วเดินกลับเส้นทางเดิม
 */

type V3 = [number, number, number];

function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function snowMat(night: boolean) {
  return {
    color: night ? "#e2ebfb" : "#f4f9ff",
    emissive: night ? "#7486c0" : "#dbeafe",
    emissiveIntensity: night ? 0.55 : 0.4,
    ...CLAY,
  } as const;
}

function fontFamily() {
  return getComputedStyle(document.body).getPropertyValue("--font-mitr").trim() || "sans-serif";
}

function useTextTex(w: number, h: number, draw: (g: CanvasRenderingContext2D, fam: string) => void, key: string) {
  const tex = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    draw(c.getContext("2d")!, fontFamily());
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => tex.dispose(), [tex]);
  return tex;
}

/* ------------------------------------------------------------------ */
/* คนตัวจิ๋ว                                                             */
/* ------------------------------------------------------------------ */

const JACKETS = ["#e86a78", "#5aae4c", "#f2c23a", "#6fa8e8", "#b58be0", "#f29a5c", "#4fb3a9"];
const HATS = ["#d94a5c", "#3d8a4a", "#f4f1ea", "#3f6fb8", "#f2c23a"];
const SKINS = ["#f6d2b4", "#e9b892", "#d29a72", "#f3c9a6"];

export interface PersonLook {
  jacket: string;
  hat: string;
  skin: string;
}

export function randomLook(r: () => number): PersonLook {
  return {
    jacket: JACKETS[Math.floor(r() * JACKETS.length)],
    hat: HATS[Math.floor(r() * HATS.length)],
    skin: SKINS[Math.floor(r() * SKINS.length)],
  };
}

/**
 * mode:
 *  - "wave"  ยืนโบกมือ
 *  - "cheer" นั่งเชียร์ (ใช้ jump() ภายนอกกำหนดจังหวะลุกขึ้นชูมือ)
 *  - "idle"  ยืนเฉยๆ ขยับตัวเบาๆ
 */
export function Person({
  position,
  rotY = 0,
  look,
  mode = "idle",
  phase = 0,
  jump,
  scale = 1,
}: {
  position: V3;
  rotY?: number;
  look: PersonLook;
  mode?: "wave" | "cheer" | "idle";
  phase?: number;
  jump?: (t: number) => number;
  scale?: number;
}) {
  const body = useRef<THREE.Group>(null);
  const armL = useRef<THREE.Group>(null);
  const armR = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime + phase;
    const b = body.current;
    if (!b) return;
    if (mode === "cheer") {
      const j = jump ? jump(clock.elapsedTime) : 0;
      b.position.y = j * 0.35 + Math.abs(Math.sin(t * 3)) * 0.03;
      const up = 0.4 + j * 2.4;
      armL.current!.rotation.z = up;
      armR.current!.rotation.z = -up;
    } else if (mode === "wave") {
      b.position.y = Math.abs(Math.sin(t * 2)) * 0.02;
      armL.current!.rotation.z = 0.25;
      armR.current!.rotation.z = -2.5 + Math.sin(t * 7) * 0.45;
    } else {
      b.rotation.z = Math.sin(t * 1.3) * 0.04;
      armL.current!.rotation.z = 0.2;
      armR.current!.rotation.z = -0.2;
    }
  });
  const g = personGeos(look);
  return (
    <group position={position} rotation={[0, rotY, 0]} scale={scale}>
      {/* ตัว + ผ้าพันคอ + หัว + หน้า + หมวก รวมเป็นชิ้นเดียว (วาดครั้งเดียว แทน 9 ครั้ง) */}
      <group ref={body}>
        <mesh geometry={g.body} material={personMat()} castShadow />
        {/* แขน (หมุนรอบไหล่) */}
        <group ref={armL} position={[-0.22, 0.62, 0]}>
          <mesh geometry={g.arm} material={personMat()} position={[0, -0.16, 0]} />
        </group>
        <group ref={armR} position={[0.22, 0.62, 0]}>
          <mesh geometry={g.arm} material={personMat()} position={[0, -0.16, 0]} />
        </group>
      </group>
    </group>
  );
}

/* ---------- รูปทรงคน: รวมชิ้นส่วนเป็น geometry เดียว ใส่สีด้วย vertex color ---------- */

let _personMat: THREE.MeshStandardMaterial | null = null;
function personMat() {
  return (_personMat ??= new THREE.MeshStandardMaterial({ vertexColors: true, ...CLAY }));
}

function painted(geo: THREE.BufferGeometry, color: string, pos: V3 = [0, 0, 0], rot: V3 = [0, 0, 0], scl: V3 = [1, 1, 1]) {
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(...pos),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)),
    new THREE.Vector3(...scl),
  );
  geo.applyMatrix4(m);
  const c = new THREE.Color(color);
  const n = geo.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) arr.set([c.r, c.g, c.b], i * 3);
  geo.setAttribute("color", new THREE.BufferAttribute(arr, 3));
  return geo;
}

const _personCache = new Map<string, { body: THREE.BufferGeometry; arm: THREE.BufferGeometry }>();
function personGeos(look: PersonLook) {
  const key = `${look.jacket}|${look.hat}|${look.skin}`;
  let g = _personCache.get(key);
  if (!g) {
    const parts = [
      painted(new THREE.CapsuleGeometry(0.22, 0.3, 6, 14), look.jacket, [0, 0.42, 0]),
      painted(new THREE.TorusGeometry(0.15, 0.06, 8, 18), look.hat, [0, 0.72, 0], [Math.PI / 2, 0, 0]),
      painted(new THREE.SphereGeometry(0.2, 18, 14), look.skin, [0, 0.92, 0]),
      painted(new THREE.SphereGeometry(0.025, 6, 6), "#2b2a35", [-0.07, 0.95, 0.18]),
      painted(new THREE.SphereGeometry(0.025, 6, 6), "#2b2a35", [0.07, 0.95, 0.18]),
      painted(new THREE.SphereGeometry(0.035, 6, 6), "#f29aa6", [-0.11, 0.88, 0.16], [0, 0, 0], [1, 0.6, 0.4]),
      painted(new THREE.SphereGeometry(0.035, 6, 6), "#f29aa6", [0.11, 0.88, 0.16], [0, 0, 0], [1, 0.6, 0.4]),
      painted(new THREE.SphereGeometry(0.2, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), look.hat, [0, 1.0, 0], [0, 0, 0], [1.05, 0.75, 1.05]),
      painted(new THREE.SphereGeometry(0.06, 10, 8), "#fbf7ef", [0, 1.17, 0]),
    ];
    g = {
      body: mergeGeometries(parts)!,
      arm: painted(new THREE.CapsuleGeometry(0.065, 0.22, 4, 8), look.jacket),
    };
    parts.forEach((p) => p.dispose());
    _personCache.set(key, g);
  }
  return g;
}

/* ------------------------------------------------------------------ */
/* อัฒจันทร์เชียร์ (ที่นั่งฝั่งเดียว)                                        */
/* ------------------------------------------------------------------ */

const ROWS = 6;
const STEP_H = 0.55;
const STEP_D = 0.9;
const SEAT_GAP = 0.56;

export function Grandstand({
  position,
  rotY = 0,
  width = 10,
  night,
  seed,
  banner,
  colors,
}: {
  position: V3;
  rotY?: number;
  width?: number;
  night: boolean;
  seed: number;
  banner: string;
  colors: [string, string];
}) {
  const snow = snowMat(night);
  const depth = ROWS * STEP_D;
  const backH = ROWS * STEP_H + 2.4;

  const seatGeo = useMemo(() => new RoundedBoxGeometry(0.44, 0.16, 0.42, 2, 0.06), []);
  const backGeo = useMemo(() => new RoundedBoxGeometry(0.44, 0.34, 0.1, 2, 0.04), []);
  const sideGeo = useMemo(() => {
    // ผนังข้างทรงขั้นบันได (ด้านหน้าต่ำ ด้านหลังสูง)
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.lineTo(0.2, 0);
    for (let i = 0; i < ROWS; i++) {
      s.lineTo(0.2 + i * STEP_D, (i + 1) * STEP_H + 0.25);
      s.lineTo(0.2 + (i + 1) * STEP_D, (i + 1) * STEP_H + 0.25);
    }
    s.lineTo(depth + 0.4, backH);
    s.lineTo(depth + 0.8, backH);
    s.lineTo(depth + 0.8, 0);
    s.lineTo(0, 0);
    return new THREE.ExtrudeGeometry(s, { depth: 0.3, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 2 });
  }, [depth, backH]);
  useEffect(
    () => () => {
      seatGeo.dispose();
      backGeo.dispose();
      sideGeo.dispose();
    },
    [seatGeo, backGeo, sideGeo],
  );

  const { seats, fans, flags } = useMemo(() => {
    const r = rng(seed);
    const per = Math.floor((width - 0.8) / SEAT_GAP);
    const x0 = -((per - 1) * SEAT_GAP) / 2;
    const seats: { x: number; row: number; color: string }[] = [];
    const fans: { x: number; row: number; look: PersonLook; phase: number }[] = [];
    for (let row = 0; row < ROWS; row++) {
      for (let k = 0; k < per; k++) {
        const x = x0 + k * SEAT_GAP;
        // ลายแถบเฉียงสองสีของทีม
        seats.push({ x, row, color: Math.floor((k + row) / 3) % 2 ? colors[0] : colors[1] });
        if (r() < 0.2 && fans.length < 16) fans.push({ x, row, look: randomLook(r), phase: r() * 10 });
      }
    }
    const flags: { x: number; color: string }[] = [];
    const flagCols = ["#e86a78", "#f2c23a", "#5aae4c", "#6fa8e8", "#fbf7ef"];
    for (let x = -width / 2 + 0.3; x <= width / 2 - 0.2; x += 0.5) flags.push({ x, color: flagCols[flags.length % flagCols.length] });
    return { seats, fans, flags };
  }, [seed, width, colors]);

  const bannerTex = useTextTex(
    1024,
    160,
    (g, fam) => {
      const grad = g.createLinearGradient(0, 0, 1024, 0);
      grad.addColorStop(0, colors[0]);
      grad.addColorStop(1, colors[1]);
      g.fillStyle = grad;
      g.beginPath();
      g.roundRect(6, 6, 1012, 148, 40);
      g.fill();
      g.fillStyle = "#ffffff";
      g.font = `800 92px ${fam}, sans-serif`;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.shadowColor = "rgba(0,0,0,0.25)";
      g.shadowBlur = 8;
      g.fillText(banner, 512, 86);
    },
    banner + colors.join(),
  );

  /** คลื่นเชียร์: วิ่งจากซ้ายไปขวาทุก ~9 วินาที */
  const jumpAt = (x: number) => (t: number) => {
    const cycle = 9;
    const front = (((t + seed) % cycle) / 3.2) * (width + 4) - width / 2 - 2;
    const d = Math.abs(x - front);
    return d < 1.2 ? Math.cos((d / 1.2) * (Math.PI / 2)) : 0;
  };

  const roofZ = -depth / 2 - 0.2;
  const roofLen = depth + 1.6;

  return (
    <group position={position} rotation={[0, rotY, 0]}>
      <SoftShadow position={[0.4, 0, -depth / 2]} size={[width * 1.5, depth * 1.9]} opacity={night ? 0.45 : 0.38} />

      {/* ขั้นอัฒจันทร์ */}
      {Array.from({ length: ROWS }, (_, i) => {
        const h = (i + 1) * STEP_H;
        return (
          <RoundedBox key={i} args={[width, h, STEP_D + 0.02]} radius={0.08} smoothness={3} position={[0, h / 2, -i * STEP_D - STEP_D / 2]} castShadow receiveShadow>
            <meshStandardMaterial color={i % 2 ? "#e4dfd6" : "#ebe7df"} {...CLAY} />
          </RoundedBox>
        );
      })}
      {/* หิมะเกาะขอบขั้น */}
      {Array.from({ length: ROWS }, (_, i) => (
        <RoundedBox key={i} args={[width + 0.05, 0.1, 0.22]} radius={0.05} smoothness={2} position={[0, (i + 1) * STEP_H + 0.03, -i * STEP_D - 0.1]}>
          <meshStandardMaterial {...snow} />
        </RoundedBox>
      ))}

      {/* ที่นั่งสีทีม */}
      <instancedMesh
        args={[seatGeo, undefined, seats.length]}
        castShadow
        ref={(m) => {
          if (!m) return;
          const o = new THREE.Object3D();
          const c = new THREE.Color();
          seats.forEach((s, i) => {
            o.position.set(s.x, (s.row + 1) * STEP_H + 0.1, -s.row * STEP_D - 0.45);
            o.updateMatrix();
            m.setMatrixAt(i, o.matrix);
            m.setColorAt(i, c.set(s.color));
          });
          m.instanceMatrix.needsUpdate = true;
          if (m.instanceColor) m.instanceColor.needsUpdate = true;
        }}
      >
        <meshStandardMaterial {...CLAY} />
      </instancedMesh>
      <instancedMesh
        args={[backGeo, undefined, seats.length]}
        ref={(m) => {
          if (!m) return;
          const o = new THREE.Object3D();
          const c = new THREE.Color();
          seats.forEach((s, i) => {
            o.position.set(s.x, (s.row + 1) * STEP_H + 0.3, -s.row * STEP_D - 0.68);
            o.updateMatrix();
            m.setMatrixAt(i, o.matrix);
            m.setColorAt(i, c.set(s.color));
          });
          m.instanceMatrix.needsUpdate = true;
          if (m.instanceColor) m.instanceColor.needsUpdate = true;
        }}
      >
        <meshStandardMaterial {...CLAY} />
      </instancedMesh>

      {/* คนดูนั่งเชียร์ */}
      {fans.map((f, i) => (
        <Person
          key={i}
          position={[f.x, (f.row + 1) * STEP_H - 0.05, -f.row * STEP_D - 0.45]}
          look={f.look}
          mode="cheer"
          phase={f.phase}
          jump={jumpAt(f.x)}
          scale={0.85}
        />
      ))}

      {/* ผนังข้าง 2 ฝั่ง + ผนังหลัง */}
      {[-1, 1].map((sd) => (
        <mesh key={sd} geometry={sideGeo} position={[sd * (width / 2 + 0.15) - 0.15, 0, 0.2]} rotation={[0, Math.PI / 2, 0]} castShadow receiveShadow>
          <meshStandardMaterial color={colors[0]} {...CLAY} />
        </mesh>
      ))}
      <RoundedBox args={[width + 0.6, backH, 0.4]} radius={0.14} smoothness={3} position={[0, backH / 2, -depth - 0.35]} castShadow receiveShadow>
        <meshStandardMaterial color="#efe9de" {...CLAY} />
      </RoundedBox>

      {/* หลังคายื่นจากผนังหลัง (cantilever) เอียงลงด้านหน้า */}
      <group position={[0, backH + 0.1, roofZ]} rotation={[0.12, 0, 0]}>
        <RoundedBox args={[width + 1.2, 0.3, roofLen]} radius={0.12} smoothness={3} castShadow receiveShadow>
          <meshStandardMaterial color={colors[1]} {...CLAY} />
        </RoundedBox>
        <RoundedBox args={[width + 1.3, 0.4, roofLen + 0.1]} radius={0.2} smoothness={4} position={[0, 0.3, 0]} castShadow>
          <meshStandardMaterial {...snow} />
        </RoundedBox>
        {/* ธงราวใต้ขอบหลังคา */}
        {flags.map((f, i) => (
          <mesh key={i} position={[f.x, -0.32, roofLen / 2 - 0.05]} rotation={[0, 0, Math.PI]} scale={[1, 1, 0.25]}>
            <coneGeometry args={[0.16, 0.36, 3]} />
            <meshStandardMaterial color={f.color} {...CLAY} />
          </mesh>
        ))}
      </group>
      {/* เสาค้ำคานหลังคาด้านหลัง */}
      {[-width / 2 + 0.6, 0, width / 2 - 0.6].map((x) => (
        <mesh key={x} position={[x, backH - 0.4, -depth + 0.4]} rotation={[-0.9, 0, 0]}>
          <cylinderGeometry args={[0.07, 0.07, 1.6, 10]} />
          <meshStandardMaterial color="#cfc8bb" {...CLAY} />
        </mesh>
      ))}

      {/* ราวกันตกด้านหน้า + ป้ายเชียร์ */}
      <RoundedBox args={[width - 0.2, 0.1, 0.1]} radius={0.04} smoothness={2} position={[0, 1.15, 0.12]}>
        <meshStandardMaterial color="#cfc8bb" {...CLAY} />
      </RoundedBox>
      {[-width / 2 + 0.3, -width / 4, 0, width / 4, width / 2 - 0.3].map((x) => (
        <mesh key={x} position={[x, 0.6, 0.12]}>
          <cylinderGeometry args={[0.05, 0.05, 1.1, 8]} />
          <meshStandardMaterial color="#cfc8bb" {...CLAY} />
        </mesh>
      ))}
      <mesh position={[0, 0.62, 0.2]}>
        <planeGeometry args={[Math.min(width - 1, 7), (Math.min(width - 1, 7) * 160) / 1024]} />
        <meshStandardMaterial map={bannerTex} transparent {...CLAY} emissive="#ffffff" emissiveMap={bannerTex} emissiveIntensity={night ? 0.35 : 0} />
      </mesh>

      {/* ลานบาสหน้าอัฒจันทร์ */}
      <Court width={Math.min(width, 9.5)} night={night} colors={colors} />

      {/* เสาไฟสนามมุมหลัง (เปิดตอนกลางคืน) */}
      {[-1, 1].map((sd) => (
        <group key={sd} position={[sd * (width / 2 + 0.6), 0, -depth - 0.4]}>
          <mesh position={[0, (backH + 2.2) / 2, 0]} castShadow>
            <cylinderGeometry args={[0.1, 0.13, backH + 2.2, 10]} />
            <meshStandardMaterial color="#9aa0ad" {...CLAY} />
          </mesh>
          <RoundedBox args={[0.9, 0.5, 0.25]} radius={0.08} smoothness={2} position={[0, backH + 2.2, 0.15]} rotation={[0.4, 0, 0]}>
            <meshStandardMaterial color={night ? "#fff6dc" : "#dfe4ee"} emissive={night ? "#fff1c8" : "#000000"} emissiveIntensity={night ? 1.4 : 0} {...CLAY} />
          </RoundedBox>
          {night && (
            <sprite position={[0, backH + 2.2, 0.5]} scale={[2.6, 2.6, 1]}>
              <spriteMaterial map={glowTexture()} color="#fff1c8" transparent opacity={0.7} depthWrite={false} blending={THREE.AdditiveBlending} />
            </sprite>
          )}
        </group>
      ))}
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* ลานบาส (กวาดหิมะออกแล้ว) วางหน้าอัฒจันทร์                               */
/* ------------------------------------------------------------------ */

function Court({ width, night, colors }: { width: number; night: boolean; colors: [string, string] }) {
  const L = width; // ยาวตามแนวอัฒจันทร์ (แกน x)
  const D = 6.4; // กว้าง (แกน z)
  const Z = 1.0 + D / 2; // กึ่งกลางลาน ห่างจากขอบหน้าอัฒจันทร์
  const snow = snowMat(night);

  const tex = useTextTex(
    1024,
    Math.round((1024 * D) / L),
    (g, fam) => {
      const w = g.canvas.width;
      const h = g.canvas.height;
      g.fillStyle = colors[0];
      g.fillRect(0, 0, w, h);
      // โซนสามวินาที + วงกลาง สีทีมที่สอง
      g.fillStyle = colors[1];
      const keyW = w * 0.17;
      const keyH = h * 0.36;
      g.fillRect(0, (h - keyH) / 2, keyW, keyH);
      g.fillRect(w - keyW, (h - keyH) / 2, keyW, keyH);
      g.beginPath();
      g.arc(w / 2, h / 2, h * 0.16, 0, Math.PI * 2);
      g.fill();
      // เส้นสนาม
      g.strokeStyle = "#ffffff";
      g.lineWidth = 9;
      const m = 14;
      g.strokeRect(m, m, w - m * 2, h - m * 2);
      g.beginPath();
      g.moveTo(w / 2, m);
      g.lineTo(w / 2, h - m);
      g.stroke();
      g.beginPath();
      g.arc(w / 2, h / 2, h * 0.16, 0, Math.PI * 2);
      g.stroke();
      g.strokeRect(m, (h - keyH) / 2, keyW - m, keyH);
      g.strokeRect(w - keyW, (h - keyH) / 2, keyW - m, keyH);
      for (const [cx, dir] of [
        [m, 1],
        [w - m, -1],
      ] as const) {
        g.beginPath();
        g.arc(cx, h / 2, h * 0.42, dir > 0 ? -Math.PI / 2 : Math.PI / 2, dir > 0 ? Math.PI / 2 : (Math.PI * 3) / 2);
        g.stroke();
      }
      // โลโก้กลางสนาม
      g.fillStyle = "rgba(255,255,255,0.95)";
      g.font = `800 ${Math.round(h * 0.1)}px ${fam}, sans-serif`;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText("SEMed", w / 2, h / 2);
    },
    "court" + colors.join() + L,
  );

  return (
    <group position={[0, 0, Z]}>
      {/* พื้นลาน + ขอบหิมะที่กวาดกองไว้รอบๆ */}
      <RoundedBox args={[L + 0.5, 0.12, D + 0.5]} radius={0.05} smoothness={2} position={[0, 0.06, 0]} receiveShadow>
        <meshStandardMaterial color="#e9e4dc" {...CLAY} />
      </RoundedBox>
      <mesh position={[0, 0.125, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[L, D]} />
        <meshStandardMaterial map={tex} {...CLAY} roughness={0.8} />
      </mesh>
      {(
        [
          [0, D / 2 + 0.45, L + 1.2, 0.9],
          [-L / 2 - 0.45, 0, 0.9, D * 0.8],
          [L / 2 + 0.45, 0, 0.9, D * 0.8],
        ] as const
      ).map(([x, z, sx, sz], i) => (
        <mesh key={i} position={[x, 0.05, z]} scale={[sx / 2, 0.22, sz / 2]}>
          <sphereGeometry args={[1, 24, 12]} />
          <meshStandardMaterial {...snow} />
        </mesh>
      ))}

      {/* แป้นบาส 2 ฝั่ง หันเข้าหากัน */}
      {[-1, 1].map((sd) => (
        <group key={sd} position={[sd * (L / 2 + 0.25), 0, 0]} rotation={[0, sd > 0 ? -Math.PI / 2 : Math.PI / 2, 0]}>
          <mesh position={[0, 1.45, 0]} castShadow>
            <cylinderGeometry args={[0.08, 0.1, 2.9, 12]} />
            <meshStandardMaterial color="#5b6170" {...CLAY} />
          </mesh>
          <mesh position={[0, 2.8, 0.25]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.05, 0.05, 0.5, 8]} />
            <meshStandardMaterial color="#5b6170" {...CLAY} />
          </mesh>
          <RoundedBox args={[1.5, 1.0, 0.08]} radius={0.04} smoothness={2} position={[0, 2.95, 0.52]} castShadow>
            <meshStandardMaterial color="#fbfbf8" {...CLAY} />
          </RoundedBox>
          <RoundedBox args={[0.55, 0.42, 0.02]} radius={0.01} smoothness={1} position={[0, 2.8, 0.57]}>
            <meshStandardMaterial color="#e04a5c" {...CLAY} />
          </RoundedBox>
          <RoundedBox args={[0.47, 0.34, 0.03]} radius={0.01} smoothness={1} position={[0, 2.8, 0.575]}>
            <meshStandardMaterial color="#fbfbf8" {...CLAY} />
          </RoundedBox>
          {/* หิมะบนแป้น */}
          <RoundedBox args={[1.55, 0.12, 0.2]} radius={0.06} smoothness={2} position={[0, 3.48, 0.52]}>
            <meshStandardMaterial {...snow} />
          </RoundedBox>
          {/* ห่วง + ตาข่าย */}
          <mesh position={[0, 2.55, 0.82]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.22, 0.025, 8, 24]} />
            <meshStandardMaterial color="#f07a2a" {...CLAY} roughness={0.6} />
          </mesh>
          <mesh position={[0, 2.38, 0.82]}>
            <cylinderGeometry args={[0.21, 0.14, 0.32, 14, 1, true]} />
            <meshStandardMaterial color="#ffffff" wireframe {...CLAY} />
          </mesh>
        </group>
      ))}

      {/* ลูกบาสวางอยู่ข้างสนาม */}
      <mesh position={[L / 2 - 1.2, 0.27, D / 2 - 0.4]} castShadow>
        <sphereGeometry args={[0.15, 20, 14]} />
        <meshStandardMaterial color="#e8762c" {...CLAY} roughness={0.75} />
      </mesh>
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* หมาดำเดินเล่น                                                         */
/* ------------------------------------------------------------------ */

const PRINTS = 48;

/** ฟองคำพูดการ์ตูน พอดีกับขนาด canvas */
function drawBubble(g: CanvasRenderingContext2D, fam: string, lines: string[], px: number) {
  const w = g.canvas.width;
  const h = g.canvas.height;
  const tailH = 44;
  const bh = h - tailH - 16;
  const cx = w / 2;
  const path = () => {
    g.beginPath();
    g.roundRect(12, 10, w - 24, bh, Math.min(70, bh / 2));
    // หางกลางล่าง ชี้ลงไปที่หัวน้องเนส
    g.moveTo(cx - 26, 10 + bh - 4);
    g.quadraticCurveTo(cx - 6, 10 + bh + tailH * 0.6, cx - 14, 10 + bh + tailH);
    g.quadraticCurveTo(cx + 18, 10 + bh + tailH * 0.5, cx + 30, 10 + bh - 4);
  };
  // เงานุ่มๆ
  g.save();
  g.translate(0, 6);
  g.fillStyle = "rgba(60,50,80,0.18)";
  path();
  g.fill();
  g.restore();
  g.fillStyle = "#fffdf6";
  g.strokeStyle = "#3a2f3f";
  g.lineWidth = 9;
  g.lineJoin = "round";
  path();
  g.stroke();
  g.fill();
  g.fillStyle = "#3a2f3f";
  g.font = `700 ${px}px ${fam}, sans-serif`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  const lh = px * 1.15;
  const y0 = 10 + bh / 2 - ((lines.length - 1) * lh) / 2 + 2;
  lines.forEach((l, i) => g.fillText(l, cx, y0 + i * lh));
}
const DOG_SPEED = 1.5;
/** ความเร็วตอนเดินกลับเส้นทางหลังฉี่เสร็จ */
const DOG_HOME_SPEED = 2.4;
/** ระยะกันชนต้นคริสต์มาสตอนวิ่งตัดลาน (เท่ากับขอบเส้นทางเดินเล่น) */
const DOG_TREE_GAP = 4.7;
/** เม็ดฉี่ที่ลอยอยู่พร้อมกันได้ */
const PEE = 36;
/** ยกขาฉี่นานเท่าไร (วินาที) */
const PEE_SEC = 2.8;

type DogMode = "walk" | "sniff" | "bark" | "run" | "pee" | "home";
type Bubble = "bark" | "ask" | "run" | "pee" | "butt" | "eat";
const BUBBLE_SIZE: Record<Bubble, [number, number]> = {
  bark: [1.45, 1.13],
  ask: [2.3, 1.61],
  run: [2.3, 1.15],
  pee: [2.3, 1.15],
  butt: [2.3, 1.15],
  eat: [2.3, 1.15],
};
/** ขนาดปกติ / ร่างยักษ์ตอนเป็นบอส */
const DOG_SCALE = 1.25;
const BOSS_SCALE = 3.2;

export function Dog({ route, night }: { route: THREE.Vector3[]; night: boolean }) {
  const curve = useMemo(() => new THREE.CatmullRomCurve3(route, true, "centripetal", 0.5), [route]);
  const length = useMemo(() => curve.getLength(), [curve]);
  /** กลางลาน (ต้นคริสต์มาส) = จุดศูนย์กลางเส้นทาง */
  const center = useMemo(() => route.reduce((a, p) => a.add(p), new THREE.Vector3()).multiplyScalar(1 / Math.max(1, route.length)).setY(0), [route]);
  const { camera, gl } = useThree();

  const root = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const tail = useRef<THREE.Group>(null);
  const legs = useRef<(THREE.Group | null)[]>([]);
  const bark = useRef<THREE.Sprite>(null);
  const prints = useRef<THREE.InstancedMesh>(null);
  const pee = useRef<THREE.InstancedMesh>(null);
  const puddle = useRef<THREE.Mesh>(null);

  const st = useRef({
    u: 0,
    walk: 0,
    mode: "walk" as DogMode,
    bubble: "bark" as Bubble,
    until: 6,
    now: 0,
    lastPrint: 0,
    printIdx: 0,
    side: 1,
    born: new Float32Array(PRINTS).fill(-99),
    pos: Array.from({ length: PRINTS }, () => new THREE.Vector3()),
    rot: new Float32Array(PRINTS),
    rand: rng(1234),
    /** วิ่งไปหาเป้า: เส้นโค้ง bezier from → ctrl → to ภายในเวลา t0..t1 */
    chase: null as null | { from: THREE.Vector3; ctrl: THREE.Vector3; to: THREE.Vector3; aim: THREE.Vector3; t0: number; t1: number },
    peeT0: 0,
    home: new THREE.Vector3(),
    drops: Array.from({ length: PEE }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), alive: false })),
    dropIdx: 0,
    lastDrop: 0,
    puddleT: -99,
    /** บอส: ร่างยักษ์ / หันก้น / กินไก่ */
    boss: false,
    butt: false,
    eat: false,
    scale: DOG_SCALE,
    frame: 0,
  });

  // คำพูดของน้องเนส: เห่าสั้นๆ / ขอไก่ / ตอนออกล่า
  const barkTex = useTextTex(256, 200, (g, fam) => drawBubble(g, fam, ["โฮ่ง!"], 64), "bark2");
  const askTex = useTextTex(400, 280, (g, fam) => drawBubble(g, fam, ["มีไก่ 🍗", "ให้เนสไหม?"], 54), "ask-chicken2");
  const runTex = useTextTex(400, 200, (g, fam) => drawBubble(g, fam, ["ไอเนสมาแล้ว!"], 56), "ines-run");
  const peeTex = useTextTex(400, 200, (g, fam) => drawBubble(g, fam, ["ฉี่ใส่ซะเลย 💦"], 52), "ines-pee");
  const buttTex = useTextTex(400, 200, (g, fam) => drawBubble(g, fam, ["🍑 ตีก้นเลย! ×3"], 52), "ines-butt");
  const eatTex = useTextTex(400, 200, (g, fam) => drawBubble(g, fam, ["งั่มๆ ไก่ 🍗"], 54), "ines-eat");
  const bubbleMat = useRef<THREE.SpriteMaterial>(null);
  const texOf = { bark: barkTex, ask: askTex, run: runTex, pee: peeTex, butt: buttTex, eat: eatTex };
  const texRef = useRef(texOf);
  texRef.current = texOf;
  const setBubble = (b: Bubble) => {
    st.current.bubble = b;
    const m = bubbleMat.current;
    if (m) {
      m.map = texRef.current[b];
      m.needsUpdate = true;
    }
  };

  const tmp = useMemo(
    () => ({ o: new THREE.Object3D(), p: new THREE.Vector3(), tan: new THREE.Vector3(), a: new THREE.Vector3(), b: new THREE.Vector3() }),
    [],
  );

  // 🐕 รับคำสั่งจากหน้าเว็บ: วิ่งไปฉี่ใส่ตุ๊กตา (พิกัดบนจอ → จุดบนพื้นหิมะ)
  useEffect(() => {
    const ray = new THREE.Raycaster();
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const onGround = (x: number, y: number) => {
      const r = gl.domElement.getBoundingClientRect();
      if (!r.width || !r.height) return null;
      ray.setFromCamera(new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, 1 - ((y - r.top) / r.height) * 2), camera);
      return ray.ray.intersectPlane(plane, new THREE.Vector3());
    };
    const onRun = (e: Event) => {
      const cue = (e as CustomEvent<DogRunCue>).detail;
      const r = root.current;
      if (!cue || !r) return;
      const to = onGround(cue.stand.x, cue.stand.y);
      const tgt = onGround(cue.target.x, cue.target.y);
      if (!to || !tgt) return;
      const s = st.current;
      const from = r.position.clone().setY(0);
      // วิ่งอ้อมต้นคริสต์มาส: ถ้ากลางทางชนลานต้นไม้ ดันจุดกลางออกไปขอบลาน
      const mid = from.clone().lerp(to, 0.5);
      const off = mid.clone().sub(center).setY(0);
      if (off.length() < DOG_TREE_GAP) {
        if (off.lengthSq() < 1e-4) off.set(0, 0, 1);
        mid.copy(center).add(off.setLength(DOG_TREE_GAP));
      }
      // quadratic bezier ที่ผ่าน mid ตอน k = 0.5
      const ctrl = mid.clone().multiplyScalar(2).sub(from.clone().add(to).multiplyScalar(0.5));
      const aim = tgt.clone().sub(to).setY(0);
      if (aim.lengthSq() < 0.04) aim.set(to.x > center.x ? -1 : 1, 0, 0);
      aim.normalize();
      s.chase = { from, ctrl, to, aim, t0: s.now, t1: s.now + Math.max(1.2, cue.strikeInMs / 1000) };
      s.mode = "run";
      setBubble("run");
    };
    // 🐕‍🦺 บอส: ร่างยักษ์ · หันก้นให้ตี · มัวกินไก่
    const onBoss = (e: Event) => {
      const cue = (e as CustomEvent<DogBossCue>).detail;
      if (!cue) return;
      const s = st.current;
      s.boss = cue.active;
      s.butt = cue.active && cue.butt;
      s.eat = cue.active && cue.chicken;
      if (s.butt) setBubble("butt");
      else if (s.eat) setBubble("eat");
    };
    window.addEventListener(DOG_RUN_EVENT, onRun);
    window.addEventListener(DOG_BOSS_EVENT, onBoss);
    return () => {
      window.removeEventListener(DOG_RUN_EVENT, onRun);
      window.removeEventListener(DOG_BOSS_EVENT, onBoss);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [camera, gl, center]);

  useFrame(({ clock }, dt) => {
    const s = st.current;
    const t = clock.elapsedTime;
    s.now = t;
    const d = Math.min(dt, 0.05);
    const r = root.current;
    if (!r) return;
    const L = legs.current;
    let yaw = r.rotation.y;
    let stride = 0; // ความแรงการก้าวขา
    let turn = 8;

    // ร่างยักษ์ตอนเป็นบอส (ขยาย/หดแบบนุ่มๆ)
    s.scale += ((s.boss ? BOSS_SCALE : DOG_SCALE) - s.scale) * Math.min(1, d * 2.5);
    r.scale.setScalar(s.scale);
    const hold = s.boss && (s.butt || s.eat) && (s.mode === "walk" || s.mode === "sniff" || s.mode === "bark");

    if (hold) {
      // หยุดเดิน: หันก้นเข้ากล้อง (ให้ตี) หรือก้มกินไก่
      curve.getPointAt(s.u, tmp.p);
      curve.getTangentAt(s.u, tmp.tan);
      r.position.set(tmp.p.x, 0, tmp.p.z);
      yaw = s.butt ? Math.PI : Math.atan2(tmp.tan.x, tmp.tan.z);
      turn = 6;
    } else if (s.mode === "walk" || s.mode === "sniff" || s.mode === "bark") {
      // สลับโหมด: เดิน ↔ หยุดดมพื้น / หยุดเห่า
      if (t > s.until) {
        if (s.mode === "walk") {
          s.mode = s.rand() < 0.4 ? "sniff" : "bark";
          const ask = s.mode === "bark" && s.rand() < 0.5;
          s.until = t + (s.mode === "bark" ? (ask ? 3.4 : 2.2) : 2.6);
          if (s.mode === "bark") setBubble(ask ? "ask" : "bark");
        } else {
          s.mode = "walk";
          s.until = t + 7 + s.rand() * 8;
        }
      }
      if (s.mode === "walk") {
        s.u = (s.u + (DOG_SPEED * d) / length) % 1;
        s.walk += d * 11;
        stride = 0.5;
      }
      curve.getPointAt(s.u, tmp.p);
      curve.getTangentAt(s.u, tmp.tan);
      r.position.set(tmp.p.x, 0, tmp.p.z);
      yaw = Math.atan2(tmp.tan.x, tmp.tan.z);
    } else if (s.mode === "run" && s.chase) {
      // วิ่งตะบึงไปหาเป้า (เร่ง-ผ่อนต้น/ท้าย)
      const c = s.chase;
      const k = Math.min(1, (t - c.t0) / Math.max(0.01, c.t1 - c.t0));
      const e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
      const q = 1 - e;
      r.position.set(
        q * q * c.from.x + 2 * q * e * c.ctrl.x + e * e * c.to.x,
        0,
        q * q * c.from.z + 2 * q * e * c.ctrl.z + e * e * c.to.z,
      );
      tmp.tan.set(2 * q * (c.ctrl.x - c.from.x) + 2 * e * (c.to.x - c.ctrl.x), 0, 2 * q * (c.ctrl.z - c.from.z) + 2 * e * (c.to.z - c.ctrl.z));
      if (tmp.tan.lengthSq() > 1e-6) yaw = Math.atan2(tmp.tan.x, tmp.tan.z);
      s.walk += d * 24;
      stride = 0.85;
      turn = 10;
      if (k >= 1) {
        s.mode = "pee";
        s.peeT0 = t;
        s.lastDrop = t;
        setBubble("pee");
      }
    } else if (s.mode === "pee" && s.chase) {
      // หันก้นให้ตุ๊กตา ยกขาหลังข้างที่หันเข้ากล้อง
      const c = s.chase;
      r.position.set(c.to.x, 0, c.to.z);
      // หันก้นให้ตุ๊กตา แต่บิดหน้าเฉียงเข้ากล้องนิดๆ ให้เห็นขาที่ยก
      yaw = Math.atan2(-c.aim.x, -c.aim.z + 0.75);
      const pt = t - s.peeT0;
      if (pt > 0.35 && pt < PEE_SEC - 0.4 && t - s.lastDrop > 0.035) {
        s.lastDrop = t;
        const dr = s.drops[s.dropIdx];
        s.dropIdx = (s.dropIdx + 1) % PEE;
        dr.alive = true;
        const k = s.scale / DOG_SCALE; // ร่างยักษ์: จุดปล่อยฉี่ใหญ่ตาม
        dr.p.set(r.position.x + c.aim.x * 0.6 * k, 0.5 * k, r.position.z + c.aim.z * 0.6 * k);
        dr.v.set(c.aim.x * 2.4 + (Math.random() - 0.5) * 0.25, 1.9 + Math.random() * 0.3, c.aim.z * 2.4 + (Math.random() - 0.5) * 0.25);
        if (s.puddleT < s.peeT0) {
          s.puddleT = t + 0.4;
          puddle.current?.position.set(r.position.x + c.aim.x * 1.45, 0.03, r.position.z + c.aim.z * 1.45);
        }
      }
      if (pt > PEE_SEC) {
        // กลับไปเดินเล่นต่อที่จุดใกล้สุดบนเส้นทาง
        let best = 0;
        let bestD = Infinity;
        for (let i = 0; i < 96; i++) {
          curve.getPointAt(i / 96, tmp.a);
          const dd = tmp.a.distanceToSquared(r.position);
          if (dd < bestD) {
            bestD = dd;
            best = i / 96;
          }
        }
        s.u = best;
        curve.getPointAt(best, s.home);
        s.home.setY(0);
        s.mode = "home";
        s.chase = null;
      }
    } else if (s.mode === "home") {
      tmp.a.copy(s.home).sub(r.position).setY(0);
      const dist = tmp.a.length();
      if (dist < 0.08) {
        s.mode = "walk";
        s.until = t + 5 + s.rand() * 5;
      } else {
        r.position.addScaledVector(tmp.a.normalize(), Math.min(dist, DOG_HOME_SPEED * d));
        yaw = Math.atan2(tmp.a.x, tmp.a.z);
        s.walk += d * 14;
        stride = 0.55;
      }
    } else {
      s.mode = "walk";
    }

    // หันตัวแบบนุ่มๆ
    let dy = yaw - r.rotation.y;
    dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    r.rotation.y += dy * Math.min(1, d * turn);

    const moving = stride > 0;
    const sw = moving ? Math.sin(s.walk) * stride : 0;
    if (L[0]) L[0].rotation.x = sw;
    if (L[3]) L[3].rotation.x = sw;
    if (L[1]) L[1].rotation.x = -sw;
    if (L[2]) L[2].rotation.x = -sw;
    // ยกขาฉี่: ขาหลังข้างที่หันเข้าหากล้อง (แกน x ของตัวหมาชี้มา +z = เข้ากล้อง)
    const lift = s.mode === "pee" ? Math.min(1, (t - s.peeT0) / 0.3) * (t - s.peeT0 > PEE_SEC - 0.3 ? Math.max(0, (PEE_SEC - (t - s.peeT0)) / 0.3) : 1) : 0;
    const camSide = -Math.sin(r.rotation.y) > 0 ? 3 : 2;
    for (const i of [2, 3]) {
      const lg = L[i];
      if (lg) lg.rotation.z = i === camSide ? lift * (i === 3 ? 1.4 : -1.4) : 0;
    }
    if (body.current) {
      body.current.position.y = moving ? Math.abs(Math.sin(s.walk)) * (s.mode === "run" ? 0.09 : 0.05) : 0;
      body.current.rotation.z = (camSide === 3 ? 1 : -1) * lift * 0.12;
    }
    if (head.current) {
      head.current.rotation.x =
        hold && s.eat
          ? 0.7 + Math.abs(Math.sin(t * 10)) * 0.15
          : s.mode === "sniff"
          ? 0.55 + Math.sin(t * 14) * 0.06
          : s.mode === "bark"
            ? -0.25 + Math.max(0, Math.sin(t * 9)) * -0.15
            : s.mode === "pee"
              ? -0.3
              : s.mode === "run"
                ? 0.12 + Math.sin(s.walk) * 0.06
                : Math.sin(s.walk * 0.5) * 0.05;
      head.current.rotation.z = s.mode === "bark" ? Math.sin(t * 3) * 0.12 : 0;
    }
    if (tail.current) tail.current.rotation.y = Math.sin(t * (moving ? 8 : hold && s.butt ? 22 : 16)) * (moving ? 0.35 : 0.6) * (s.mode === "run" || s.mode === "pee" || hold ? 1.4 : 1);

    // ฟองคำพูด
    const b = bark.current;
    if (b) {
      const on = hold || s.mode === "bark" || s.mode === "run" || (s.mode === "pee" && t - s.peeT0 < 1.0);
      if (!hold && (s.bubble === "butt" || s.bubble === "eat") && s.mode === "bark") setBubble("bark");
      // เด้งตอนโผล่ แล้วลอยขึ้นลงเบาๆ (ไม่กระพริบขยายตลอด)
      // ร่างยักษ์: ฟองคำพูดไม่ต้องใหญ่ตามตัวมาก (ไม่งั้นบังจอ)
      const k = on ? Math.sqrt(DOG_SCALE / s.scale) : 0;
      const [bw, bh] = BUBBLE_SIZE[s.bubble];
      b.scale.lerp(tmp.p.set(bw * k, bh * k, 1), Math.min(1, d * 12));
      b.visible = b.scale.x > 0.02;
      b.position.y = 1.35 + b.scale.y / 2 + Math.sin(t * 3) * 0.04;
      if (bubbleMat.current) bubbleMat.current.rotation = on ? Math.sin(t * 2.4) * 0.04 : 0;
    }

    // บอกหน้าเว็บว่าหมาอยู่ตรงไหนบนจอ (ไว้เล็งของใส่บอส) ทุก 6 เฟรม
    if (++s.frame % 6 === 0) {
      const rect = gl.domElement.getBoundingClientRect();
      tmp.b.set(r.position.x, 0.5 * s.scale, r.position.z).project(camera);
      dogScreen.x = rect.left + ((tmp.b.x + 1) / 2) * rect.width;
      dogScreen.y = rect.top + ((1 - tmp.b.y) / 2) * rect.height;
      dogScreen.at = Date.now();
    }

    // 💦 เม็ดฉี่โค้งลงพื้น + แอ่งเหลืองบนหิมะ (ค่อยๆ จาง)
    const pm2 = pee.current;
    if (pm2) {
      for (let i = 0; i < PEE; i++) {
        const dr = s.drops[i];
        if (dr.alive) {
          dr.v.y -= 9.8 * d;
          dr.p.addScaledVector(dr.v, d);
          if (dr.p.y < 0.04) dr.alive = false;
        }
        tmp.o.position.copy(dr.p);
        tmp.o.rotation.set(0, 0, 0);
        tmp.o.scale.setScalar(dr.alive ? 1 : 0);
        tmp.o.updateMatrix();
        pm2.setMatrixAt(i, tmp.o.matrix);
      }
      pm2.instanceMatrix.needsUpdate = true;
    }
    const pd = puddle.current;
    if (pd) {
      const age = t - s.puddleT;
      const k = age < 0 ? 0 : age < 2 ? age / 2 : Math.max(0, 1 - (age - 2) / 25);
      pd.visible = k > 0.01;
      pd.scale.set(k, k * 0.75, 1);
    }

    // รอยเท้าบนหิมะ (ค่อยๆ จางหาย)
    const pm = prints.current;
    if (pm) {
      if (moving && s.walk - s.lastPrint > Math.PI) {
        s.lastPrint = s.walk;
        s.side = -s.side;
        const i = s.printIdx;
        s.printIdx = (i + 1) % PRINTS;
        const side = new THREE.Vector3(Math.cos(r.rotation.y), 0, -Math.sin(r.rotation.y)).multiplyScalar(0.09 * s.side);
        s.pos[i].set(r.position.x + side.x, 0.035, r.position.z + side.z);
        s.rot[i] = r.rotation.y;
        s.born[i] = t;
      }
      for (let i = 0; i < PRINTS; i++) {
        const age = t - s.born[i];
        const k = age < 0 || age > 9 ? 0 : 1 - age / 9;
        tmp.o.position.copy(s.pos[i]);
        tmp.o.rotation.set(-Math.PI / 2, 0, s.rot[i]);
        tmp.o.scale.setScalar(k);
        tmp.o.updateMatrix();
        pm.setMatrixAt(i, tmp.o.matrix);
      }
      pm.instanceMatrix.needsUpdate = true;
    }
  });

  const fur = night ? "#40405a" : "#3b3a46";
  const furMat = <meshStandardMaterial color={fur} emissive={night ? "#20253f" : "#000000"} emissiveIntensity={night ? 0.5 : 0} roughness={0.62} />;
  const muzzleMat = <meshStandardMaterial color={night ? "#5c5a70" : "#5b5764"} roughness={0.7} />;

  return (
    <>
      <instancedMesh ref={prints} args={[undefined, undefined, PRINTS]} renderOrder={2}>
        <circleGeometry args={[0.07, 10]} />
        <meshBasicMaterial color={night ? "#5a6aa8" : "#b8c6e6"} transparent opacity={0.75} depthWrite={false} toneMapped={false} />
      </instancedMesh>

      {/* 💦 เม็ดฉี่ + แอ่งเหลืองบนหิมะ */}
      <instancedMesh ref={pee} args={[undefined, undefined, PEE]} frustumCulled={false}>
        <sphereGeometry args={[0.075, 8, 6]} />
        <meshBasicMaterial color="#ffc61a" toneMapped={false} />
      </instancedMesh>
      <mesh ref={puddle} rotation={[-Math.PI / 2, 0, 0]} visible={false} renderOrder={2}>
        <circleGeometry args={[0.5, 24]} />
        <meshBasicMaterial color="#f2c53d" transparent opacity={0.55} depthWrite={false} toneMapped={false} />
      </mesh>

      <group ref={root} scale={1.25}>
        <SoftShadow position={[0, 0, 0]} size={[1.0, 1.3]} opacity={0.42} />
        <group ref={body}>
          {/* ลำตัวทรงขนมปังก้อนป้อม (หันไปทาง +z) + อกตุ้ย */}
          <mesh position={[0, 0.43, -0.02]} rotation={[Math.PI / 2, 0, 0]} scale={[1.08, 1, 0.95]} castShadow>
            <capsuleGeometry args={[0.22, 0.3, 10, 20]} />
            {furMat}
          </mesh>
          <mesh position={[0, 0.45, 0.2]} castShadow>
            <sphereGeometry args={[0.215, 22, 18]} />
            {furMat}
          </mesh>
          {/* ขาสั้น: หน้าซ้าย หน้าขวา หลังซ้าย หลังขวา */}
          {(
            [
              [-0.13, 0.2],
              [0.13, 0.2],
              [-0.13, -0.22],
              [0.13, -0.22],
            ] as const
          ).map(([x, z], i) => (
            <group
              key={i}
              position={[x, 0.3, z]}
              ref={(g) => {
                legs.current[i] = g;
              }}
            >
              <mesh position={[0, -0.15, 0]} castShadow>
                <capsuleGeometry args={[0.072, 0.15, 6, 12]} />
                {furMat}
              </mesh>
              <mesh position={[0, -0.27, 0.03]} scale={[1, 0.6, 1.25]}>
                <sphereGeometry args={[0.068, 10, 8]} />
                {furMat}
              </mesh>
            </group>
          ))}
          {/* หางชี้ขึ้น */}
          <group ref={tail} position={[0, 0.55, -0.38]} rotation={[-0.55, 0, 0]}>
            <mesh position={[0, 0, -0.1]} rotation={[Math.PI / 2, 0, 0]}>
              <capsuleGeometry args={[0.045, 0.16, 6, 10]} />
              {furMat}
            </mesh>
          </group>
          {/* ปลอกคอแดง + ป้ายชื่อทอง */}
          <mesh position={[0, 0.58, 0.3]} rotation={[1.2, 0, 0]}>
            <torusGeometry args={[0.165, 0.035, 10, 28]} />
            <meshStandardMaterial color="#e04a5c" {...CLAY} />
          </mesh>
          <mesh position={[0, 0.47, 0.43]}>
            <sphereGeometry args={[0.04, 12, 10]} />
            <meshStandardMaterial color="#f2c23a" metalness={0.4} roughness={0.35} />
          </mesh>
          {/* หัว */}
          <group ref={head} position={[0, 0.72, 0.36]}>
            <mesh castShadow>
              <sphereGeometry args={[0.2, 24, 18]} />
              {furMat}
            </mesh>
            {/* ปากกระบอกยื่น */}
            <mesh position={[0, -0.055, 0.16]} rotation={[Math.PI / 2, 0, 0]} scale={[1.15, 1, 0.85]}>
              <capsuleGeometry args={[0.085, 0.08, 8, 14]} />
              {muzzleMat}
            </mesh>
            <mesh position={[0, -0.02, 0.29]} scale={[1.25, 0.85, 0.9]}>
              <sphereGeometry args={[0.04, 12, 10]} />
              <meshStandardMaterial color="#0c0c10" roughness={0.2} />
            </mesh>
            {/* ตาเม็ดดำแวววาว */}
            {[-0.08, 0.08].map((x) => (
              <group key={x} position={[x, 0.045, 0.165]}>
                <mesh>
                  <sphereGeometry args={[0.036, 14, 12]} />
                  <meshStandardMaterial color="#7a4a26" roughness={0.2} />
                </mesh>
                <mesh position={[0, 0, 0.016]}>
                  <sphereGeometry args={[0.023, 12, 10]} />
                  <meshStandardMaterial color="#0d0807" roughness={0.15} />
                </mesh>
                <mesh position={[0.012, 0.014, 0.034]}>
                  <sphereGeometry args={[0.011, 8, 6]} />
                  <meshBasicMaterial color="#ffffff" toneMapped={false} />
                </mesh>
              </group>
            ))}
            {/* หูตกแนบหัว */}
            {[-1, 1].map((sd) => (
              <mesh key={sd} position={[sd * 0.175, -0.03, -0.01]} rotation={[0.15, 0, sd * 0.22]} scale={[0.32, 1, 0.68]}>
                <sphereGeometry args={[0.13, 14, 12]} />
                {furMat}
              </mesh>
            ))}
            {/* ลิ้น */}
            <mesh position={[0, -0.135, 0.19]} rotation={[0.5, 0, 0]} scale={[0.6, 0.25, 1]}>
              <sphereGeometry args={[0.06, 10, 8]} />
              <meshStandardMaterial color="#f28a9a" {...CLAY} />
            </mesh>
          </group>
        </group>
        <sprite ref={bark} position={[0, 1.6, 0.35]} scale={[0, 0, 1]} visible={false}>
          <spriteMaterial ref={bubbleMat} map={barkTex} transparent depthWrite={false} toneMapped={false} />
        </sprite>
      </group>
    </>
  );
}
