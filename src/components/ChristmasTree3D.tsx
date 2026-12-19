"use client";

import { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { ContactShadows, RoundedBox } from "@react-three/drei";
import * as THREE from "three";
import { treeLevel } from "./ChristmasTree";
import { CLAY, glowTexture, SoftShadow, ThrottledShadows } from "./three/soft";
import { firTierGeometry } from "./three/fir";

const LIGHT_COLORS = ["#ff8a95", "#ffd77a", "#8fd0ff", "#8fe3b0", "#ffaee0"];

/**
 * ชั้นใบทรงกรวยซ้อนกัน (แบบต้นสนจริง) : [ขอบล่าง y, ยอด y, รัศมีฐาน]
 * ขอบล่างแต่ละชั้นทำเป็นกิ่งหยักห้อยลง ปลายกิ่งมีหิมะเกาะ
 */
const TIERS: [number, number, number][] = [
  [0.45, 3.0, 2.5],
  [1.45, 3.95, 2.05],
  [2.4, 4.8, 1.62],
  [3.3, 5.6, 1.2],
  [4.15, 6.25, 0.8],
];

/** รัศมีลำต้นที่ความสูง y (ใช้ชั้นที่ป่องที่สุดตรงนั้น) */
function radiusAt(y: number) {
  let best = 0;
  for (const [y0, y1, r] of TIERS) {
    if (y < y0 || y > y1) continue;
    const t = (y - y0) / (y1 - y0);
    best = Math.max(best, r * (1 - t) * (1 - 0.1 * Math.sin(Math.PI * t)));
  }
  return best;
}

/** จุดบนผิวต้นที่ความสูง y (ใช้วางลูกบอล/ไฟ/สายรุ้ง) */
function onCone(y: number, angle: number, inset = 0.06) {
  const r = radiusAt(y);
  if (r < 0.2) return null;
  const rad = r + inset;
  return new THREE.Vector3(Math.cos(angle) * rad, y, Math.sin(angle) * rad);
}

function Star({ lit, night }: { lit: boolean; night: boolean }) {
  const ref = useRef<THREE.Group>(null);
  const geo = useMemo(() => {
    const shape = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
      const rad = i % 2 ? 0.26 : 0.6;
      const p = [Math.cos(a) * rad, Math.sin(a) * rad] as const;
      if (i) shape.lineTo(...p);
      else shape.moveTo(...p);
    }
    shape.closePath();
    const g = new THREE.ExtrudeGeometry(shape, { depth: 0.16, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 3 });
    g.center();
    return g;
  }, []);
  useFrame(({ clock }) => {
    if (!ref.current) return;
    const k = lit ? 1 + Math.sin(clock.elapsedTime * 2) * 0.06 : 0.8;
    ref.current.scale.setScalar(k);
  });
  return (
    <group ref={ref} position={[0, 6.55, 0]}>
      <mesh geometry={geo} castShadow>
        <meshStandardMaterial
          color={lit ? "#ffd447" : "#c9cdd6"}
          emissive={lit ? "#ffb81f" : "#000000"}
          emissiveIntensity={lit ? (night ? 1.6 : 0.6) : 0}
          metalness={0}
          roughness={0.7}
          toneMapped={!lit}
        />
      </mesh>
      {lit && (
        <sprite scale={[2.4, 2.4, 1]}>
          <spriteMaterial map={glowTexture()} color="#ffe27a" transparent opacity={night ? 0.9 : 0.55} depthWrite={false} blending={THREE.AdditiveBlending} />
        </sprite>
      )}
    </group>
  );
}

function Lights({ night }: { night: boolean }) {
  const bulbs = useMemo(() => {
    const out: { p: THREE.Vector3; color: string; phase: number }[] = [];
    // ไฟพันเป็นเกลียวรอบต้น
    const turns = 4.2;
    const n = 64;
    for (let i = 0; i < n; i++) {
      const t = i / n;
      const y = 0.7 + t * 5.3;
      const p = onCone(y, t * turns * Math.PI * 2, 0.1);
      if (p) out.push({ p, color: LIGHT_COLORS[i % LIGHT_COLORS.length], phase: i * 0.7 });
    }
    return out;
  }, []);
  const sprites = useRef<(THREE.Sprite | null)[]>([]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    bulbs.forEach((b, i) => {
      const s = sprites.current[i];
      if (s) (s.material as THREE.SpriteMaterial).opacity = (night ? 0.45 : 0.25) + 0.5 * (0.5 + 0.5 * Math.sin(t * 3 + b.phase));
    });
  });
  const tex = glowTexture();
  return (
    <group>
      {bulbs.map((b, i) => (
        <group key={i} position={b.p}>
          <mesh>
            <sphereGeometry args={[0.09, 12, 12]} />
            <meshStandardMaterial color={b.color} emissive={b.color} emissiveIntensity={night ? 1.8 : 0.7} {...CLAY} />
          </mesh>
          <sprite
            ref={(s) => {
              sprites.current[i] = s;
            }}
            scale={[0.55, 0.55, 1]}
          >
            <spriteMaterial map={tex} color={b.color} transparent depthWrite={false} blending={THREE.AdditiveBlending} />
          </sprite>
        </group>
      ))}
    </group>
  );
}

function Gift({ position, size, color, ribbon, rot = 0 }: { position: [number, number, number]; size: [number, number, number]; color: string; ribbon: string; rot?: number }) {
  const [w, h, d] = size;
  return (
    <group position={[position[0], h / 2, position[2]]} rotation={[0, rot, 0]}>
      <SoftShadow position={[0.05, -h / 2, 0.05]} size={[w * 2, d * 2]} opacity={0.35} />
      <RoundedBox args={size} radius={0.12} smoothness={4} castShadow receiveShadow>
        <meshStandardMaterial color={color} {...CLAY} />
      </RoundedBox>
      <mesh>
        <boxGeometry args={[w + 0.03, h + 0.03, d * 0.2]} />
        <meshStandardMaterial color={ribbon} {...CLAY} />
      </mesh>
      <mesh>
        <boxGeometry args={[w * 0.2, h + 0.02, d + 0.02]} />
        <meshStandardMaterial color={ribbon} {...CLAY} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 0.1, h / 2 + 0.06, 0]} rotation={[0, 0, s * 0.6]}>
          <torusGeometry args={[0.09, 0.035, 8, 16]} />
          <meshStandardMaterial color={ribbon} {...CLAY} />
        </mesh>
      ))}
    </group>
  );
}

function Train() {
  const ref = useRef<THREE.Group>(null);
  const R = 2.75;
  useFrame((_, dt) => {
    if (ref.current) ref.current.rotation.y += dt * 0.45;
  });
  const car = (angle: number, kind: "loco" | "wagon", color: string, key: number) => (
    <group key={key} position={[Math.cos(angle) * R, 0, -Math.sin(angle) * R]} rotation={[0, angle, 0]}>
      <RoundedBox args={[0.42, 0.32, 0.62]} radius={0.06} smoothness={2} position={[0, 0.3, 0]} castShadow>
        <meshStandardMaterial color={color} {...CLAY} />
      </RoundedBox>
      {kind === "loco" ? (
        <>
          <RoundedBox args={[0.42, 0.32, 0.26]} radius={0.05} smoothness={2} position={[0, 0.6, 0.18]} castShadow>
            <meshStandardMaterial color="#6f86c9" {...CLAY} />
          </RoundedBox>
          <mesh position={[0, 0.6, -0.18]} castShadow>
            <cylinderGeometry args={[0.07, 0.09, 0.3, 12]} />
            <meshStandardMaterial color="#4a4e6a" {...CLAY} />
          </mesh>
        </>
      ) : (
        <mesh position={[0, 0.5, 0]}>
          <boxGeometry args={[0.3, 0.12, 0.4]} />
          <meshStandardMaterial color={["#ffd447", "#4be38a", "#5cc0ff"][key % 3]} />
        </mesh>
      )}
      {[-0.2, 0.2].map((z) =>
        [-0.22, 0.22].map((x) => (
          <mesh key={`${x}${z}`} position={[x, 0.12, z]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.1, 0.1, 0.06, 14]} />
            <meshStandardMaterial color="#4a4e6a" {...CLAY} />
          </mesh>
        )),
      )}
    </group>
  );
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]} receiveShadow>
        <ringGeometry args={[R - 0.22, R + 0.22, 64]} />
        <meshStandardMaterial color="#c9a98a" {...CLAY} />
      </mesh>
      <group ref={ref}>
        {car(0, "loco", "#d6394f", 0)}
        {car(-0.3, "wagon", "#2f9e64", 1)}
        {car(-0.6, "wagon", "#f2a531", 2)}
      </group>
    </group>
  );
}

/** กระถางไม้ทรงถังใต้ต้นคริสต์มาส + หิมะพอกโคน ให้ต้นดูตั้งบนพื้นอย่างมั่นคง */
const PLANTER_H = 0.8;
function Planter({ night }: { night: boolean }) {
  const wood = night ? "#a87e5c" : "#c49671";
  const woodDark = night ? "#8f6a4c" : "#a97c5a";
  const snow = {
    color: night ? "#e6eefc" : "#f4f9ff",
    emissive: night ? "#7a8cc6" : "#dbeafe",
    emissiveIntensity: night ? 0.5 : 0.5,
    ...CLAY,
  };
  const staves = 14;
  return (
    <group>
      {/* กองหิมะรอบฐานกระถาง */}
      <mesh position={[0, 0.02, 0]} scale={[1, 0.3, 1]} receiveShadow>
        <sphereGeometry args={[1.95, 48, 24]} />
        <meshStandardMaterial {...snow} />
      </mesh>
      {[0, 1, 2, 3, 4, 5, 6].map((i) => {
        const a = (i / 7) * Math.PI * 2 + 0.3;
        return (
          <mesh key={i} position={[Math.cos(a) * 1.55, 0.12, Math.sin(a) * 1.55]} scale={[1, 0.5, 1]} castShadow>
            <sphereGeometry args={[0.42 + (i % 3) * 0.08, 24, 16]} />
            <meshStandardMaterial {...snow} />
          </mesh>
        );
      })}
      {/* ตัวถังไม้ */}
      <mesh position={[0, PLANTER_H / 2, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[1.18, 1.0, PLANTER_H, 40]} />
        <meshStandardMaterial color={wood} {...CLAY} />
      </mesh>
      {/* ร่องแผ่นไม้ */}
      {Array.from({ length: staves }, (_, i) => {
        const a = (i / staves) * Math.PI * 2;
        return (
          <mesh key={i} position={[Math.cos(a) * 1.1, PLANTER_H / 2, Math.sin(a) * 1.1]} rotation={[0, -a, 0.09]}>
            <boxGeometry args={[0.035, PLANTER_H * 0.98, 0.05]} />
            <meshStandardMaterial color={woodDark} {...CLAY} />
          </mesh>
        );
      })}
      {/* ห่วงรัดสีแดงสองเส้น */}
      {[0.2, PLANTER_H - 0.16].map((y, i) => (
        <mesh key={i} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[1.03 + (y / PLANTER_H) * 0.16, 0.06, 10, 48]} />
          <meshStandardMaterial color="#e06a78" {...CLAY} />
        </mesh>
      ))}
      {/* ขอบปากถัง + หิมะพูนในกระถาง */}
      <mesh position={[0, PLANTER_H, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.18, 0.09, 12, 48]} />
        <meshStandardMaterial color={woodDark} {...CLAY} />
      </mesh>
      <mesh position={[0, PLANTER_H - 0.02, 0]} scale={[1, 0.32, 1]} castShadow>
        <sphereGeometry args={[1.15, 40, 20]} />
        <meshStandardMaterial {...snow} />
      </mesh>
    </group>
  );
}

function Tree({ count, night }: { count: number; night: boolean }) {
  const lv = treeLevel(count);
  const spin = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (spin.current) spin.current.rotation.y += dt * 0.18;
  });

  const ornaments = useMemo(() => {
    const cols = ["#ec6a7a", "#f3c96a", "#7cc4f0", "#ec6a7a", "#d9dcff"];
    const out: { p: THREE.Vector3; c: string; r: number }[] = [];
    for (let i = 0; i < 24; i++) {
      const y = 0.75 + ((i * 0.618) % 1) * 5.0;
      const p = onCone(y, i * 2.39996, 0.1);
      if (p) out.push({ p, c: cols[i % cols.length], r: 0.15 + (i % 3) * 0.03 });
    }
    return out;
  }, []);

  const garland = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 200; i++) {
      const t = i / 200;
      const p = onCone(0.6 + t * 5.2, -t * 3 * Math.PI * 2 + 1, 0.05);
      if (p) pts.push(p);
    }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 260, 0.075, 10, false);
  }, []);

  const tiers = useMemo(() => TIERS.map(([y0, y1, r], i) => firTierGeometry(y0, y1, r, i, night, i === TIERS.length - 1)), [night]);
  useEffect(() => () => tiers.forEach((g) => g.dispose()), [tiers]);
  return (
    <>
      <SoftShadow position={[0.2, 0, 0.2]} size={[6.2, 5.2]} opacity={night ? 0.55 : 0.45} />
      <Planter night={night} />
      {/* ตัวต้นตั้งอยู่บนกระถาง */}
      <group position={[0, PLANTER_H, 0]}>
      <group ref={spin}>
        <mesh position={[0, 0.3, 0]} castShadow>
          <capsuleGeometry args={[0.32, 0.4, 6, 14]} />
          <meshStandardMaterial color="#b08463" {...CLAY} />
        </mesh>
        {tiers.map((g, i) => (
          <mesh key={i} geometry={g} castShadow receiveShadow>
            <meshStandardMaterial vertexColors {...CLAY} roughness={0.85} />
          </mesh>
        ))}
        <mesh geometry={garland} castShadow>
          <meshStandardMaterial color="#f3cf7a" {...CLAY} roughness={0.75} />
        </mesh>
        {ornaments.map((o, i) => (
          <mesh key={i} position={o.p} castShadow>
            <sphereGeometry args={[o.r, 20, 16]} />
            <meshStandardMaterial color={o.c} {...CLAY} roughness={0.6} />
          </mesh>
        ))}
        {lv.lights && <Lights night={night} />}
      </group>

      <Star lit={lv.star} night={night} />
      </group>

      {lv.gifts && (
        <>
          <Gift position={[-1.5, 0, 1.3]} size={[0.75, 0.6, 0.75]} color="#d6394f" ribbon="#f4c152" rot={0.3} />
          <Gift position={[1.45, 0, 1.25]} size={[0.9, 0.5, 0.7]} color="#5cc0ff" ribbon="#ffffff" rot={-0.4} />
          <Gift position={[0.35, 0, 1.85]} size={[0.5, 0.42, 0.5]} color="#4be38a" ribbon="#d6394f" rot={0.8} />
          <Gift position={[-0.75, 0, 1.95]} size={[0.55, 0.38, 0.55]} color="#f4c152" ribbon="#d6394f" rot={-0.2} />
          <Gift position={[1.9, 0, -0.2]} size={[0.6, 0.55, 0.6]} color="#9b5de5" ribbon="#ffd447" rot={0.5} />
          <Train />
        </>
      )}
    </>
  );
}

/** พื้นที่วาดเดิม (px ของกล่อง) และส่วนที่ขยายเพิ่มด้านบน กันยอดดาว/แสงดาวโดนขอบ canvas ตัด */
const BASE_TOP = 90;
const BASE_H = 380 + BASE_TOP + 30;
const EXTRA_TOP = 80;

export default function ChristmasTree3D({
  count,
  night,
  paused = false,
  zoom = 1,
}: {
  count: number;
  night: boolean;
  paused?: boolean;
  zoom?: number;
}) {
  return (
    // ขยายพื้นที่วาดออกนอกกล่อง 300×380 เล็กน้อย กันรถไฟ/แสงดาวโดนตัด
    <div className="pointer-events-none absolute" style={{ left: -80, right: -80, top: -(BASE_TOP + EXTRA_TOP), bottom: -30 }}>
      <Canvas
        frameloop={paused ? "never" : "always"}
        shadows="percentage"
        // ต้นไม้ถูกย่อ/ขยายด้วย CSS transform (ตามขนาดลาน + ซูม) ซึ่งไม่ทำให้เกิด resize event
        // → วัดขนาดจาก layout จริง (offsetSize) แล้วเพิ่ม dpr ตามซูมแทน ภาพจะคมและไม่โดนตัด
        resize={{ offsetSize: true }}
        dpr={[1, Math.min(2, 2 * zoom)]}
        gl={{ antialias: true, alpha: true }}
        camera={{ fov: 30, near: 0.5, far: 60, position: [0, 4.6, 16] }}
        onCreated={({ camera, gl }) => {
          camera.lookAt(0, 3.35, 0);
          // canvas สูงขึ้น EXTRA_TOP แต่ภาพเดิมต้องอยู่ที่เดิม ขนาดเท่าเดิม: มองเป็นหน้าต่างที่ใหญ่กว่ากรอบเดิม
          // (ขยายขึ้นด้านบน + กว้างตามสัดส่วนให้พิกเซลต่อหน่วยเท่าเดิม)
          const k = (BASE_H + EXTRA_TOP) / BASE_H;
          if (camera instanceof THREE.PerspectiveCamera) camera.setViewOffset(1, 1, -(k - 1) / 2, -(k - 1), k, k);
          gl.toneMapping = THREE.NeutralToneMapping;
        }}
        style={{ pointerEvents: "none" }}
      >
        <hemisphereLight args={night ? ["#a3abee", "#4a5190", 1.4] : ["#fff6ee", "#dfe3f7", 1.6]} />
        <directionalLight
          position={[-5, 10, 8]}
          intensity={night ? 0.4 : 1.0}
          color={night ? "#c0c8ff" : "#ffe8d2"}
          castShadow
          shadow-mapSize={[1024, 1024]}
          shadow-radius={12}
          shadow-bias={-0.0005}
          shadow-camera-left={-5}
          shadow-camera-right={5}
          shadow-camera-top={8}
          shadow-camera-bottom={-2}
        />
        {night && <pointLight position={[0, 3, 3]} intensity={6} color="#ffb874" distance={8} />}
        <ThrottledShadows />
        <Tree count={count} night={night} />
        <ContactShadows position={[0, 0.01, 0]} scale={9} far={4} blur={3} opacity={night ? 0.4 : 0.28} resolution={512} frames={1} color="#2a2f5c" />
      </Canvas>
    </div>
  );
}
