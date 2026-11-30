"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, Instance, Instances, RoundedBox, Stars } from "@react-three/drei";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import * as THREE from "three";
import { candyTexture, CLAY, glowTexture, snowTextures, SoftShadow, warmPoolTexture, windowTexture } from "./three/soft";

/**
 * ฉากหมู่บ้านหิมะ 3D เต็มจอ สไตล์ดินปั้น / ของเล่นจิ๋ว (Cozy Claymorphism / Miniature Toy Diorama)
 * - ตึกอยู่แถบบน (เหมือนเดิม) ส่วนลานด้านล่างเป็นพื้นหิมะ 3D ที่ตุ๊กตา (HTML) ยืนทับอยู่
 * - กล้องล็อกนิ่ง ไม่ลอยไปมา เพราะตุ๊กตาเป็น HTML วางตามพิกัดจอ ถ้ากล้องขยับพื้นจะไหลใต้ตุ๊กตา
 * - พื้นหิมะ procedural + เกล็ดวิบวับ, เนินหิมะ, ทางเดินหิน, เสาไฟ, รั้วไม้, แท่งลูกกวาด
 * - คู่สีหลัก: แสงไฟส้มอุ่นตกกระทบหิมะสีฟ้าเย็น
 */

/** สุ่มแบบกำหนด seed ได้ (ให้ฉากเหมือนเดิมทุกครั้ง) */
function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** ตึกถูกจัดกรอบไว้ในแถบบนสุดของจอเท่านี้ (เท่ากับฉากเดิมก่อนขยายเต็มจอ) */
const SCENE_FRAC = 0.6;
const CAM_POS = new THREE.Vector3(9, 7.5, 33);
const CAM_TARGET = new THREE.Vector3(0, 6.2, 0);
const DOOR = new THREE.Vector3(-0.3, 0, 5.4);
const PLAZA_R = 3.1;

const LIGHT_COLORS = ["#ff8a95", "#ffd77a", "#8fe3b0", "#8fd0ff", "#ffaee0"];
const WARM = "#ffb46e";

const PALETTE = {
  day: { skyTop: "#a9cdf0", skyMid: "#d3e2f6", fog: "#dde3f5", hill: "#eef3fc" },
  night: { skyTop: "#0b1030", skyMid: "#242c63", fog: "#46508f", hill: "#aab7e0" },
};

/** วัสดุหิมะ: กลางคืนเรืองฟ้าอ่อนเหมือนรับแสงจันทร์ ไม่ให้มืดจนเหมือนก้อนหิน */
function snowMat(night: boolean) {
  return {
    color: night ? "#e2ebfb" : "#f4f9ff",
    emissive: night ? "#7486c0" : "#dbeafe",
    emissiveIntensity: night ? 0.55 : 0.4,
    ...CLAY,
  } as const;
}

/**
 * วัสดุกองหิมะ: ขาวอมฟ้า #f4f9ff และด้านที่ไม่โดนแสง/ขอบ ไล่เป็นฟ้าอ่อน #dbeafe (ไม่ออกเทาอมน้ำตาล)
 * ใช้ fresnel ใน shader ให้ขอบกองหิมะเรืองฟ้าอ่อนนุ่มๆ
 */
function useMoundMaterial(night: boolean) {
  return useMemo(() => {
    const m = new THREE.MeshStandardMaterial({
      color: night ? "#e6eefc" : "#f4f9ff",
      emissive: night ? "#7a8cc6" : "#dbeafe",
      emissiveIntensity: night ? 0.5 : 0.55,
      roughness: 0.92,
      metalness: 0,
    });
    const rim = new THREE.Color(night ? "#b9c8f2" : "#dbeafe");
    m.onBeforeCompile = (shader) => {
      shader.uniforms.rimColor = { value: rim };
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nuniform vec3 rimColor;")
        .replace(
          "#include <dithering_fragment>",
          `#include <dithering_fragment>
          float rimF = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 2.2);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, rimColor, rimF * 0.65);`,
        );
    };
    m.customProgramCacheKey = () => `mound-rim-${night}`;
    return m;
  }, [night]);
}

type V3 = [number, number, number];

/* ------------------------------------------------------------------ */
/* กล้อง + จุดอ้างอิงบนพื้น                                              */
/* ------------------------------------------------------------------ */

/**
 * ตั้งกล้องให้ตึกอยู่ตำแหน่ง/ขนาดเดิมในแถบบน SCENE_FRAC แล้วขยายมุมมองลงล่างเต็มจอ (setViewOffset)
 * และคืนจุดบนพื้นใต้โคนต้นคริสต์มาส (HTML) กับจุดหน้าสุดของลาน
 */
function useStage(treeAnchorY: number) {
  const { camera, size } = useThree();
  const [pts, setPts] = useState<{ tree: THREE.Vector3; front: THREE.Vector3 } | null>(null);
  useLayoutEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    const fullH = size.height * SCENE_FRAC;
    cam.position.copy(CAM_POS);
    cam.lookAt(CAM_TARGET);
    cam.aspect = size.width / fullH;
    cam.setViewOffset(size.width, fullH, 0, 0, size.width, size.height);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();

    const ray = new THREE.Raycaster();
    const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const hit = (fx: number, fy: number) => {
      ray.setFromCamera(new THREE.Vector2(fx * 2 - 1, 1 - fy * 2), cam);
      return ray.ray.intersectPlane(ground, new THREE.Vector3());
    };
    const tree = hit(0.5, treeAnchorY) ?? new THREE.Vector3(2, 0, 14);
    const front = hit(0.5, 0.985) ?? new THREE.Vector3(3, 0, 24);
    // กันกรณีจอสูงมาก จุดหน้าสุดไกลเกิน
    if (front.distanceTo(tree) > 16) front.copy(tree).add(front.clone().sub(tree).setLength(16));
    setPts({ tree, front });
  }, [camera, size.width, size.height, treeAnchorY]);
  return pts;
}

/* ------------------------------------------------------------------ */
/* พื้นหิมะ + เกล็ดวิบวับ                                                 */
/* ------------------------------------------------------------------ */

function SnowGround({ night }: { night: boolean }) {
  const { map, bump } = useMemo(() => snowTextures(46), []);
  return (
    // พื้นไม่รับเงาจริง (กัน shadow acne เป็นปื้นมัว) ใช้เงาฟุ้ง + ContactShadows แทน
    <mesh rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[400, 400]} />
      <meshStandardMaterial
        map={map}
        bumpMap={bump}
        bumpScale={2.2}
        color={night ? "#d3def4" : "#f2f7ff"}
        emissive={night ? "#5d6fa6" : "#dce8f8"}
        emissiveIntensity={night ? 0.42 : 0.32}
        {...CLAY}
        roughness={0.95}
      />
    </mesh>
  );
}

function Sparkles({ night }: { night: boolean }) {
  const groups = useMemo(() => {
    const r = rng(77);
    return [0, 1, 2].map(() => {
      const n = 700;
      const arr = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        arr[i * 3] = -48 + r() * 96;
        arr[i * 3 + 1] = 0.05;
        arr[i * 3 + 2] = -6 + r() * 34;
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(arr, 3));
      return g;
    });
  }, []);
  const mats = useRef<(THREE.PointsMaterial | null)[]>([]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    mats.current.forEach((m, i) => {
      if (m) m.opacity = (night ? 0.55 : 0.4) * Math.max(0, Math.sin(t * 1.3 + i * 2.1));
    });
  });
  return (
    <>
      {groups.map((g, i) => (
        <points key={i} geometry={g}>
          <pointsMaterial
            ref={(m) => {
              mats.current[i] = m;
            }}
            map={glowTexture()}
            size={0.22}
            color={night ? "#e6efff" : "#ffffff"}
            transparent
            depthWrite={false}
            blending={THREE.AdditiveBlending}
            sizeAttenuation
          />
        </points>
      ))}
    </>
  );
}

/** วงแสงอุ่นบนพื้น */
function LightPool({ position, size, night, strength = 1 }: { position: V3; size: number; night: boolean; strength?: number }) {
  return (
    <mesh position={[position[0], 0.03, position[2]]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={2}>
      <planeGeometry args={[size, size]} />
      <meshBasicMaterial
        map={warmPoolTexture()}
        transparent
        opacity={(night ? 0.8 : 0.22) * strength}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        toneMapped={false}
      />
    </mesh>
  );
}

/** เนินหิมะนูนๆ */
function Mound({ position, s, night, stretch = 1.6 }: { position: V3; s: number; night: boolean; stretch?: number }) {
  const mat = useMoundMaterial(night);
  return (
    <group position={position}>
      <SoftShadow position={[0.25 * s, 0, 0.2 * s]} size={[s * stretch * 2.4, s * 1.9]} opacity={night ? 0.26 : 0.16} />
      <mesh scale={[s * stretch, s * 0.42, s]} material={mat} castShadow>
        <sphereGeometry args={[1, 36, 20]} />
      </mesh>
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* ทางเดินหิน                                                             */
/* ------------------------------------------------------------------ */

const STONE_COLORS = ["#d4cbdc", "#ddd3c8", "#c8c3d8", "#e0d8e6", "#d6cdc4"];

function buildPath(tree: THREE.Vector3, front: THREE.Vector3) {
  const r = rng(5);
  const stones: { p: V3; s: V3; rot: number; c: string }[] = [];
  const lay = (a: THREE.Vector3, b: THREE.Vector3, rows: number) => {
    const dir = b.clone().sub(a);
    const len = dir.length();
    dir.normalize();
    const n = new THREE.Vector3(-dir.z, 0, dir.x);
    for (let d = 0.4; d < len; d += 0.82) {
      const c = a.clone().addScaledVector(dir, d);
      for (let k = 0; k < rows; k++) {
        const off = (k - (rows - 1) / 2) * 0.66 + (r() - 0.5) * 0.12;
        const p = c.clone().addScaledVector(n, off).addScaledVector(dir, (r() - 0.5) * 0.18);
        stones.push({
          p: [p.x, 0.05, p.z],
          s: [0.5 + r() * 0.16, 1, 0.42 + r() * 0.14],
          rot: Math.atan2(dir.x, dir.z) + (r() - 0.5) * 0.4,
          c: STONE_COLORS[Math.floor(r() * STONE_COLORS.length)],
        });
      }
    }
  };
  // ประตู → ขอบลานต้นไม้
  const toTree = tree.clone().sub(DOOR);
  const inner = DOOR.clone().addScaledVector(toTree.clone().normalize(), Math.max(0, toTree.length() - PLAZA_R - 0.4));
  lay(DOOR, inner, 3);
  // วงลานหินรอบต้นคริสต์มาส
  for (const [rad, count] of [
    [PLAZA_R, 26],
    [PLAZA_R + 0.72, 31],
  ] as const) {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + r() * 0.05;
      stones.push({
        p: [tree.x + Math.cos(a) * rad, 0.05, tree.z + Math.sin(a) * rad],
        s: [0.5 + r() * 0.12, 1, 0.44 + r() * 0.1],
        rot: -a + (r() - 0.5) * 0.3,
        c: STONE_COLORS[Math.floor(r() * STONE_COLORS.length)],
      });
    }
  }
  // ขอบลานต้นไม้ → หน้าจอ
  const toFront = front.clone().sub(tree).normalize();
  lay(tree.clone().addScaledVector(toFront, PLAZA_R + 0.4), front, 3);
  return { stones, inner, toTree: toTree.normalize(), toFront };
}

/** ระยะจากจุดถึงทางเดิน (ใช้กันเนินหิมะ/พร็อพไม่ให้ทับทาง) */
function distToSegment(p: THREE.Vector3, a: THREE.Vector3, b: THREE.Vector3) {
  const ab = b.clone().sub(a);
  const t = Math.max(0, Math.min(1, p.clone().sub(a).dot(ab) / ab.lengthSq()));
  return p.distanceTo(a.clone().addScaledVector(ab, t));
}

/* ------------------------------------------------------------------ */
/* พร็อพ: เสาไฟ รั้ว แท่งลูกกวาด                                           */
/* ------------------------------------------------------------------ */

function LampPost({ position, night }: { position: V3; night: boolean }) {
  const metal = night ? "#4a5578" : "#56607e";
  return (
    <group position={position}>
      <SoftShadow position={[0.2, 0, 0.15]} size={[1.6, 1.3]} opacity={0.45} />
      <LightPool position={[0, 0, 0]} size={6} night={night} />
      <RoundedBox args={[0.5, 0.4, 0.5]} radius={0.14} smoothness={4} position={[0, 0.2, 0]} castShadow>
        <meshStandardMaterial color={metal} {...CLAY} />
      </RoundedBox>
      <mesh position={[0, 1.5, 0]} castShadow>
        <capsuleGeometry args={[0.08, 2.3, 6, 12]} />
        <meshStandardMaterial color={metal} {...CLAY} />
      </mesh>
      {/* โคมไฟ */}
      <RoundedBox args={[0.5, 0.6, 0.5]} radius={0.12} smoothness={4} position={[0, 2.95, 0]}>
        {night ? (
          <meshBasicMaterial map={windowTexture("warm")} toneMapped={false} />
        ) : (
          <meshStandardMaterial color="#fff1d8" emissive="#ffd9a0" emissiveIntensity={0.35} {...CLAY} />
        )}
      </RoundedBox>
      <mesh position={[0, 3.34, 0]} scale={[1, 0.55, 1]} castShadow>
        <sphereGeometry args={[0.38, 24, 16]} />
        <meshStandardMaterial color={metal} {...CLAY} />
      </mesh>
      {/* หิมะบนหลังคาโคม */}
      <mesh position={[0, 3.5, 0]} scale={[1, 0.45, 1]}>
        <sphereGeometry args={[0.34, 24, 16]} />
        <meshStandardMaterial {...snowMat(night)} />
      </mesh>
      {/* โบว์แดง */}
      <mesh position={[0, 2.45, 0.11]}>
        <sphereGeometry args={[0.1, 14, 12]} />
        <meshStandardMaterial color="#e85a6c" {...CLAY} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 0.14, 2.47, 0.1]} scale={[1.2, 0.8, 0.6]}>
          <sphereGeometry args={[0.1, 14, 12]} />
          <meshStandardMaterial color="#e85a6c" {...CLAY} />
        </mesh>
      ))}
      {night && (
        <>
          <pointLight position={[0, 2.8, 0]} color={WARM} intensity={9} distance={7.5} decay={1.6} />
          <sprite position={[0, 2.95, 0]} scale={[2.2, 2.2, 1]}>
            <spriteMaterial map={glowTexture()} color="#ffc27e" transparent opacity={0.75} depthWrite={false} blending={THREE.AdditiveBlending} />
          </sprite>
        </>
      )}
    </group>
  );
}

function Fence({ from, to, night }: { from: V3; to: V3; night: boolean }) {
  const a = new THREE.Vector3(...from);
  const b = new THREE.Vector3(...to);
  const len = a.distanceTo(b);
  const mid = a.clone().add(b).multiplyScalar(0.5);
  const ang = Math.atan2(b.x - a.x, b.z - a.z) - Math.PI / 2;
  const posts = Math.max(2, Math.round(len / 1.1) + 1);
  const wood = "#c49a76";
  return (
    <group position={[mid.x, 0, mid.z]} rotation={[0, ang, 0]}>
      <SoftShadow position={[0.1, 0, 0.25]} size={[len + 0.8, 1.1]} opacity={0.3} />
      {Array.from({ length: posts }, (_, i) => {
        const x = -len / 2 + (i / (posts - 1)) * len;
        return (
          <group key={i} position={[x, 0, 0]}>
            <mesh position={[0, 0.45, 0]} castShadow>
              <capsuleGeometry args={[0.09, 0.7, 6, 10]} />
              <meshStandardMaterial color={wood} {...CLAY} />
            </mesh>
            <mesh position={[0, 0.95, 0]} scale={[1, 0.6, 1]}>
              <sphereGeometry args={[0.13, 14, 10]} />
              <meshStandardMaterial {...snowMat(night)} />
            </mesh>
          </group>
        );
      })}
      {[0.38, 0.68].map((y) => (
        <RoundedBox key={y} args={[len, 0.12, 0.08]} radius={0.04} smoothness={2} position={[0, y, 0]} castShadow>
          <meshStandardMaterial color={wood} {...CLAY} />
        </RoundedBox>
      ))}
      <mesh position={[0, 0.76, 0]} rotation={[0, 0, Math.PI / 2]}>
        <capsuleGeometry args={[0.06, len - 0.2, 4, 8]} />
        <meshStandardMaterial {...snowMat(night)} />
      </mesh>
    </group>
  );
}

function CandyCane({ position, rotY = 0, s = 1 }: { position: V3; rotY?: number; s?: number }) {
  const geo = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 12; i++) pts.push(new THREE.Vector3(0, (i / 12) * 1.25, 0));
    for (let i = 1; i <= 14; i++) {
      const a = (i / 14) * Math.PI;
      pts.push(new THREE.Vector3(0.26 - Math.cos(a) * 0.26, 1.25 + Math.sin(a) * 0.26, 0));
    }
    pts.push(new THREE.Vector3(0.52, 1.1, 0));
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 64, 0.085, 12, false);
  }, []);
  return (
    <group position={position} rotation={[0, rotY, 0]} scale={s}>
      <SoftShadow position={[0.15, 0, 0.1]} size={[0.9, 0.7]} opacity={0.35} />
      <mesh geometry={geo} castShadow>
        <meshStandardMaterial map={candyTexture()} {...CLAY} roughness={0.7} />
      </mesh>
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* ไฟประดับ / ป้าย / ตึก                                                  */
/* ------------------------------------------------------------------ */

function StringLights({ points, night }: { points: { p: THREE.Vector3; color: string; phase: number }[]; night: boolean }) {
  const sprites = useRef<(THREE.Sprite | null)[]>([]);
  useFrame(({ clock }) => {
    if (!night) return;
    const t = clock.elapsedTime;
    points.forEach((l, i) => {
      const s = sprites.current[i];
      if (s) (s.material as THREE.SpriteMaterial).opacity = 0.3 + 0.45 * (0.5 + 0.5 * Math.sin(t * 2.2 + l.phase));
    });
  });
  return (
    <group>
      {points.map((l, i) => (
        <group key={i} position={l.p}>
          <mesh>
            <sphereGeometry args={[0.11, 12, 12]} />
            <meshStandardMaterial color={l.color} emissive={l.color} emissiveIntensity={night ? 1.6 : 0.1} {...CLAY} />
          </mesh>
          {night && (
            <sprite
              ref={(s) => {
                sprites.current[i] = s;
              }}
              scale={[0.9, 0.9, 1]}
            >
              <spriteMaterial map={glowTexture()} color={l.color} transparent depthWrite={false} blending={THREE.AdditiveBlending} />
            </sprite>
          )}
        </group>
      ))}
    </group>
  );
}

function Sign({ text, night, position, width }: { text: string; night: boolean; position: V3; width: number }) {
  const tex = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 2048;
    c.height = 384;
    const g = c.getContext("2d")!;
    const fam = getComputedStyle(document.body).getPropertyValue("--font-mitr").trim() || "sans-serif";
    const spaced = text.split("").join(String.fromCharCode(8202));
    // ย่อขนาดตัวอักษรให้พอดีความกว้างป้าย (ชื่อยาวก็ไม่ล้น)
    let px = 240;
    g.font = `700 ${px}px ${fam}, sans-serif`;
    const w = g.measureText(spaced).width;
    if (w > 1900) px = Math.floor((px * 1900) / w);
    g.font = `700 ${px}px ${fam}, sans-serif`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.shadowColor = night ? "rgba(255,190,120,0.95)" : "rgba(120,110,160,0.25)";
    g.shadowBlur = night ? 30 : 10;
    g.fillStyle = night ? "#ffe3b8" : "#6a6596";
    g.fillText(spaced, 1024, 200);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }, [text, night]);
  useEffect(() => () => tex.dispose(), [tex]);
  return (
    <mesh position={position}>
      <planeGeometry args={[width, width * 0.1875]} />
      <meshBasicMaterial map={tex} transparent toneMapped={false} />
    </mesh>
  );
}

interface BuildingProps {
  position: V3;
  W: number;
  H: number;
  D: number;
  wall: string;
  trim: string;
  night: boolean;
  seed: number;
  entrance?: boolean;
  sign?: string;
}

function Building({ position, W, H, D, wall, trim, night, seed, entrance, sign }: BuildingProps) {
  const geo = useMemo(
    () => ({
      frame: new RoundedBoxGeometry(1.08, 1.0, 0.22, 3, 0.1),
      glass: new RoundedBoxGeometry(0.84, 0.76, 0.2, 3, 0.09),
      sill: new RoundedBoxGeometry(1.22, 0.2, 0.36, 3, 0.09),
    }),
    [],
  );

  const { windows, lights, lumps, drips } = useMemo(() => {
    const rand = rng(seed);
    const win: { pos: V3; rotY: number; lit: boolean }[] = [];
    const topLimit = H - (sign ? 2.0 : 1.0);
    const floors: number[] = [];
    for (let y = 1.8; y + 0.8 < topLimit; y += 1.45) floors.push(y);
    const step = 1.6;
    const cols = Math.max(1, Math.floor((W - 1.4) / step));
    const xStart = -((cols - 1) * step) / 2;
    const depthCols = Math.max(1, Math.floor((D - 1.4) / step));
    const zStart = -((depthCols - 1) * step) / 2;
    for (const y of floors) {
      for (let c = 0; c < cols; c++) {
        const x = xStart + c * step;
        if (entrance && y < 2 && Math.abs(x + 0.4) < 2.1) continue;
        win.push({ pos: [x, y, D / 2], rotY: 0, lit: rand() > 0.3 });
      }
      for (let c = 0; c < depthCols; c++) win.push({ pos: [W / 2, y, zStart + c * step], rotY: Math.PI / 2, lit: rand() > 0.38 });
    }

    const li: { p: THREE.Vector3; color: string; phase: number }[] = [];
    const y0 = H - 0.35;
    const addString = (a: [number, number], b: [number, number], seg: number, per: number) => {
      const n = seg * per;
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        const sag = Math.sin(((i % per) / per) * Math.PI) * 0.32;
        li.push({
          p: new THREE.Vector3(a[0] + (b[0] - a[0]) * t, y0 - sag, a[1] + (b[1] - a[1]) * t),
          color: LIGHT_COLORS[i % LIGHT_COLORS.length],
          phase: rand() * Math.PI * 2,
        });
      }
    };
    addString([-W / 2 + 0.3, D / 2 + 0.18], [W / 2 - 0.1, D / 2 + 0.18], Math.round(W / 1.6), 4);
    addString([W / 2 + 0.18, D / 2 - 0.1], [W / 2 + 0.18, -D / 2 + 0.3], Math.round(D / 1.6), 4);

    const lu: { pos: V3; s: number }[] = [];
    const ring = (n: number, from: [number, number], to: [number, number]) => {
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n;
        lu.push({ pos: [from[0] + (to[0] - from[0]) * t, H + 0.55, from[1] + (to[1] - from[1]) * t], s: 0.5 + rand() * 0.22 });
      }
    };
    const ex = W / 2 + 0.15;
    const ez = D / 2 + 0.15;
    ring(Math.round(W / 0.8), [-ex, ez], [ex, ez]);
    ring(Math.round(D / 0.8), [ex, ez], [ex, -ez]);
    ring(Math.round(W / 0.8), [ex, -ez], [-ex, -ez]);
    ring(Math.round(D / 0.8), [-ex, -ez], [-ex, ez]);

    const dr: { pos: V3; h: number; rotY: number }[] = [];
    for (let x = -W / 2 + 0.6; x < W / 2 - 0.3; x += 0.9 + rand() * 1.1) dr.push({ pos: [x, H, D / 2 + 0.28], h: 0.25 + rand() * 0.45, rotY: 0 });
    for (let z = D / 2 - 0.6; z > -D / 2 + 0.3; z -= 0.9 + rand() * 1.1) dr.push({ pos: [W / 2 + 0.28, H, z], h: 0.25 + rand() * 0.45, rotY: Math.PI / 2 });

    return { windows: win, lights: li, lumps: lu, drips: dr };
  }, [W, H, D, seed, entrance, sign]);

  const lit = windows.filter((w) => night && w.lit);
  const unlit = windows.filter((w) => !night || !w.lit);
  const glassOff = night ? windowTexture("off") : windowTexture("day");
  const snow = snowMat(night);
  const inset = (w: { pos: V3; rotY: number }, d: number): V3 => [w.pos[0] + (w.rotY ? d : 0), w.pos[1], w.pos[2] + (w.rotY ? 0 : d)];

  return (
    <group position={position}>
      <SoftShadow position={[0.6, 0, 0.6]} size={[W * 1.55, D * 1.75]} opacity={night ? 0.5 : 0.42} />

      <RoundedBox args={[W, H, D]} radius={0.85} smoothness={6} position={[0, H / 2, 0]} castShadow receiveShadow>
        <meshStandardMaterial color={wall} {...CLAY} />
      </RoundedBox>
      <RoundedBox args={[W + 0.35, 0.7, D + 0.35]} radius={0.3} smoothness={4} position={[0, 0.35, 0]} receiveShadow>
        <meshStandardMaterial color={trim} {...CLAY} />
      </RoundedBox>

      <Instances limit={windows.length} geometry={geo.frame} castShadow receiveShadow>
        <meshStandardMaterial color={trim} {...CLAY} />
        {windows.map((w, i) => (
          <Instance key={i} position={w.pos} rotation={[0, w.rotY, 0]} />
        ))}
      </Instances>
      <Instances limit={windows.length} geometry={geo.glass}>
        <meshStandardMaterial map={glassOff} {...CLAY} roughness={0.75} />
        {unlit.map((w, i) => (
          <Instance key={i} position={inset(w, 0.04)} rotation={[0, w.rotY, 0]} />
        ))}
      </Instances>
      {night && (
        <>
          <Instances limit={windows.length} geometry={geo.glass}>
            <meshBasicMaterial map={windowTexture("warm")} toneMapped={false} />
            {lit.map((w, i) => (
              <Instance key={i} position={inset(w, 0.04)} rotation={[0, w.rotY, 0]} />
            ))}
          </Instances>
          <Instances limit={windows.length}>
            <planeGeometry args={[2.1, 1.9]} />
            <meshBasicMaterial map={glowTexture()} color="#ffb066" transparent opacity={0.35} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
            {lit.map((w, i) => (
              <Instance key={i} position={inset(w, 0.2)} rotation={[0, w.rotY, 0]} />
            ))}
          </Instances>
        </>
      )}
      <Instances limit={windows.length} geometry={geo.sill} castShadow>
        <meshStandardMaterial {...snow} />
        {windows.map((w, i) => {
          const off = 0.16;
          const p: V3 = w.rotY === 0 ? [w.pos[0], w.pos[1] - 0.56, w.pos[2] + off] : [w.pos[0] + off, w.pos[1] - 0.56, w.pos[2]];
          return <Instance key={i} position={p} rotation={[0, w.rotY, 0]} />;
        })}
      </Instances>

      {/* หลังคาหิมะฟูหนาแบบมาร์ชเมลโลว์ */}
      <RoundedBox args={[W + 0.6, 1.0, D + 0.6]} radius={0.48} smoothness={6} position={[0, H + 0.25, 0]} castShadow receiveShadow>
        <meshStandardMaterial {...snow} />
      </RoundedBox>
      <RoundedBox args={[W - 1.2, 0.7, D - 1.2]} radius={0.34} smoothness={6} position={[0, H + 0.75, 0]} castShadow>
        <meshStandardMaterial {...snow} />
      </RoundedBox>
      <Instances limit={lumps.length} castShadow>
        <sphereGeometry args={[1, 24, 18]} />
        <meshStandardMaterial {...snow} />
        {lumps.map((l, i) => (
          <Instance key={i} position={l.pos} scale={[l.s * 1.25, l.s * 0.85, l.s * 1.15]} />
        ))}
      </Instances>
      <Instances limit={drips.length}>
        <capsuleGeometry args={[0.16, 1, 6, 12]} />
        <meshStandardMaterial {...snow} />
        {drips.map((d, i) => (
          <Instance key={i} position={[d.pos[0], d.pos[1] - d.h / 2, d.pos[2]]} scale={[1, d.h, 1]} rotation={[0, d.rotY, 0]} />
        ))}
      </Instances>

      <StringLights points={lights} night={night} />
      {sign && <Sign text={sign} night={night} position={[0, H - 1.1, D / 2 + 0.02]} width={W - 2.2} />}

      {/* เนินหิมะพอกรอบฐานตึก */}
      <Mound position={[-W / 2 + 0.2, 0, D / 2 + 0.3]} s={1.0} night={night} />
      <Mound position={[W / 2 - 0.2, 0, D / 2 + 0.4]} s={1.15} night={night} />
      <Mound position={[W / 2 + 0.5, 0, -D / 4]} s={0.95} night={night} stretch={1.3} />

      {entrance && (
        <group position={[-0.4, 0, D / 2]}>
          <RoundedBox args={[2.7, 1.9, 0.3]} radius={0.14} smoothness={4} position={[0, 1.0, 0.05]}>
            {night ? (
              <meshBasicMaterial map={windowTexture("warm")} toneMapped={false} />
            ) : (
              <meshStandardMaterial map={windowTexture("day")} {...CLAY} roughness={0.75} />
            )}
          </RoundedBox>
          <RoundedBox args={[0.12, 1.9, 0.1]} radius={0.05} smoothness={2} position={[0, 1.0, 0.22]}>
            <meshStandardMaterial color={trim} {...CLAY} />
          </RoundedBox>
          <RoundedBox args={[3.6, 0.36, 1.3]} radius={0.17} smoothness={4} position={[0, 2.15, 0.62]} castShadow>
            <meshStandardMaterial color="#e86a78" {...CLAY} />
          </RoundedBox>
          <RoundedBox args={[3.5, 0.34, 1.2]} radius={0.16} smoothness={4} position={[0, 2.43, 0.62]} castShadow>
            <meshStandardMaterial {...snow} />
          </RoundedBox>
          <mesh position={[0, 3.15, 0.2]} castShadow>
            <torusGeometry args={[0.38, 0.17, 16, 36]} />
            <meshStandardMaterial color="#5fae86" {...CLAY} />
          </mesh>
          <mesh position={[0, 2.78, 0.34]}>
            <sphereGeometry args={[0.14, 18, 14]} />
            <meshStandardMaterial color="#ec6a7a" {...CLAY} />
          </mesh>
          <LightPool position={[0, 0, 1.6]} size={7} night={night} strength={1.1} />
          {night && (
            <>
              <pointLight position={[0, 1.3, 1.8]} color={WARM} intensity={16} distance={10} decay={2} />
              <mesh position={[0, 1.0, 0.3]}>
                <planeGeometry args={[5, 3.6]} />
                <meshBasicMaterial map={glowTexture()} color="#ffb066" transparent opacity={0.45} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
              </mesh>
            </>
          )}
        </group>
      )}
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* ตึก SEMed (อาชีวเวชศาสตร์ไทย) ปั้นแบบดินน้ำมันจากภาพ render จริง        */
/*  - ชั้นล่างเปิดโล่ง 2 ชั้น เสาขาว + โถงกระจก + กรอบประตูสีเหลือง          */
/*  - ผนังหน้าบุระแนงอลูมิเนียมแนวตั้ง กรอบเบจ                              */
/*  - ป้ายใบไม้สีเบจ "อาชีวเวชศาสตร์ไทย" + ใบไม้เขียว + โลโก้ SEMed สีทอง    */
/*  - กระบะต้นไม้ชั้น 2 ด้านขวา, สระน้ำ (กลายเป็นน้ำแข็ง) + แปลงดอกไม้หน้าตึก  */
/* ------------------------------------------------------------------ */

const SEMED = {
  body: "#ece3d1",
  frame: "#d9c7a2",
  trim: "#f7f1e6",
  finBack: "#8e939b",
  fin: "#d3d6db",
  leafBeige: "#d6c193",
  green: "#5aae4c",
  greenDark: "#3f8a3a",
  gold: "#f2c23a",
  yellow: "#f4c63d",
  core: "#a79d8a",
  shrub: "#5f9e57",
};

function fontFamily() {
  return getComputedStyle(document.body).getPropertyValue("--font-mitr").trim() || "sans-serif";
}

/** texture จาก canvas (วาดครั้งเดียว ทิ้งเมื่อ unmount) */
function useCanvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, deps: unknown[]) {
  const tex = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    draw(c.getContext("2d")!);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => tex.dispose(), [tex]);
  return tex;
}

/** แผ่นป้ายรูปใบไม้โค้ง (ปลายซ้ายบนม้วนขึ้น) ขนาดราว 6 × 3.8 */
function bannerShape() {
  const s = new THREE.Shape();
  s.moveTo(-3.0, -1.5);
  s.lineTo(-3.0, 1.1);
  s.bezierCurveTo(-3.0, 2.15, -1.95, 2.35, -1.15, 1.65);
  s.bezierCurveTo(-0.3, 0.95, 0.9, 1.15, 2.1, 1.15);
  s.bezierCurveTo(2.75, 1.15, 3.0, 0.8, 3.0, 0.2);
  s.lineTo(3.0, -1.15);
  s.bezierCurveTo(3.0, -1.7, 2.65, -1.95, 2.05, -1.95);
  s.lineTo(-2.45, -1.95);
  s.bezierCurveTo(-2.8, -1.95, -3.0, -1.8, -3.0, -1.5);
  return s;
}

/** ใบไม้เขียว ปลายแหลมชี้ขวาบน */
function leafShape() {
  const s = new THREE.Shape();
  s.moveTo(-1.0, -1.35);
  s.bezierCurveTo(-1.25, 0.55, 0.15, 1.45, 1.1, 1.55);
  s.bezierCurveTo(1.25, 0.25, 0.45, -1.2, -1.0, -1.35);
  return s;
}

function SemedBuilding({ night }: { night: boolean }) {
  const W = 13;
  const H = 10;
  const FRONT = 2.4; // ผนังกระจกโถงชั้นล่าง (ถอยเข้าไป)
  const CLAD_Z = 4.2; // หน้ากรอบระแนง
  const CLAD_Y0 = 4.0;
  const CLAD_Y1 = 9.5;
  const snow = snowMat(night);

  const geo = useMemo(
    () => ({
      banner: new THREE.ExtrudeGeometry(bannerShape(), { depth: 0.16, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.1, bevelSegments: 4, curveSegments: 32 }),
      leaf: new THREE.ExtrudeGeometry(leafShape(), { depth: 0.14, bevelEnabled: true, bevelThickness: 0.09, bevelSize: 0.08, bevelSegments: 4, curveSegments: 32 }),
      sideWin: new RoundedBoxGeometry(1.3, 0.8, 0.16, 2, 0.06),
    }),
    [],
  );
  useEffect(() => () => Object.values(geo).forEach((g) => g.dispose()), [geo]);

  const { fins, sideWins, shrubs, lumps, drips, lights } = useMemo(() => {
    const rand = rng(77);
    const fins: number[] = [];
    for (let x = -6.25; x <= 6.25; x += 0.24) fins.push(x);

    const sideWins: { pos: V3; lit: boolean }[] = [];
    for (const y of [5.0, 6.6, 8.2]) for (const z of [-0.6, 1.2]) sideWins.push({ pos: [W / 2 + 0.02, y, z], lit: rand() > 0.3 });
    for (const y of [1.6, 3.2]) sideWins.push({ pos: [W / 2 + 0.02, y, 1.2], lit: rand() > 0.2 });

    // พุ่มไม้บนกระบะชั้น 2 + แนวพุ่มไม้หน้าตึก
    const shrubs: { pos: V3; s: number }[] = [];
    for (let x = 2.0; x <= 6.0; x += 0.42) shrubs.push({ pos: [x, 2.75, 3.3 + (rand() - 0.5) * 0.3], s: 0.32 + rand() * 0.12 });
    for (let x = -6.0; x <= -2.6; x += 0.5) shrubs.push({ pos: [x, 0.62, 4.25 + (rand() - 0.5) * 0.2], s: 0.3 + rand() * 0.1 });

    const lumps: { pos: V3; s: number }[] = [];
    const ring = (n: number, from: [number, number], to: [number, number], y: number) => {
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n;
        lumps.push({ pos: [from[0] + (to[0] - from[0]) * t, y, from[1] + (to[1] - from[1]) * t], s: 0.42 + rand() * 0.2 });
      }
    };
    const ex = W / 2 + 0.2;
    ring(17, [-ex, CLAD_Z + 0.1], [ex, CLAD_Z + 0.1], H + 0.5);
    ring(10, [ex, CLAD_Z], [ex, -4.2], H + 0.5);

    const drips: { pos: V3; h: number; rotY: number }[] = [];
    for (let x = -W / 2 + 0.5; x < W / 2 - 0.3; x += 0.8 + rand() * 1.1) drips.push({ pos: [x, H, CLAD_Z + 0.3], h: 0.25 + rand() * 0.45, rotY: 0 });
    for (let z = CLAD_Z - 0.4; z > -4; z -= 0.9 + rand() * 1.1) drips.push({ pos: [W / 2 + 0.3, H, z], h: 0.25 + rand() * 0.45, rotY: Math.PI / 2 });

    // สายไฟประดับห้อยใต้ขอบกรอบระแนง และตามแนวกระบะต้นไม้
    const lights: { p: THREE.Vector3; color: string; phase: number }[] = [];
    const string = (a: V3, b: V3, seg: number, per: number, sagH = 0.3) => {
      const n = seg * per;
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        const sag = Math.sin(((i % per) / per) * Math.PI) * sagH;
        lights.push({
          p: new THREE.Vector3(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag, a[2] + (b[2] - a[2]) * t),
          color: LIGHT_COLORS[i % LIGHT_COLORS.length],
          phase: rand() * Math.PI * 2,
        });
      }
    };
    string([-W / 2 + 0.2, CLAD_Y0 - 0.25, CLAD_Z + 0.15], [W / 2 - 0.2, CLAD_Y0 - 0.25, CLAD_Z + 0.15], 8, 4);
    string([W / 2 + 0.25, H - 0.3, CLAD_Z - 0.3], [W / 2 + 0.25, H - 0.3, -3.8], 5, 4);
    string([1.9, 2.55, 4.2], [6.2, 2.55, 4.2], 3, 4, 0.18);

    return { fins, sideWins, shrubs, lumps, drips, lights };
  }, []);

  // ข้อความบนป้ายใบไม้เบจ
  const bannerTex = useCanvasTex(
    1024,
    640,
    (g) => {
      const fam = fontFamily();
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillStyle = "#3f8f36";
      g.font = `700 128px ${fam}, sans-serif`;
      g.fillText("อาชีวเวชศาสตร์ไทย", 512, 250);
      g.font = `600 64px ${fam}, sans-serif`;
      g.fillText("Thai Occupational Medicine", 512, 380);
      g.font = `600 72px ${fam}, sans-serif`;
      g.fillStyle = "#5f6b4f";
      g.fillText("by", 370, 490);
      g.fillStyle = "#c98f0e";
      g.font = `800 86px ${fam}, sans-serif`;
      g.fillText("SEMed", 540, 490);
    },
    [],
  );

  // โลโก้ SEMed ตัวทอง (กลางคืนเรืองแสง)
  const logoTex = useCanvasTex(
    1024,
    320,
    (g) => {
      const fam = fontFamily();
      g.textAlign = "left";
      g.textBaseline = "middle";
      g.font = `800 210px ${fam}, sans-serif`;
      if (night) {
        g.shadowColor = "rgba(255,200,80,0.95)";
        g.shadowBlur = 36;
      }
      g.lineWidth = 14;
      g.strokeStyle = night ? "#7a4d10" : "#6b4a1c";
      g.strokeText("SEMed", 40, 170);
      g.fillStyle = night ? "#ffd864" : SEMED.gold;
      g.fillText("SEMed", 40, 170);
      const w = g.measureText("SEMed").width;
      // ใบไม้เขียว + ลูกศรชี้ขึ้นท้ายโลโก้
      g.shadowBlur = 0;
      g.fillStyle = "#6cc04a";
      g.beginPath();
      g.ellipse(40 + w * 0.79, 70, 34, 20, -0.6, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = night ? "#ffd864" : SEMED.gold;
      g.lineWidth = 20;
      g.lineCap = "round";
      g.beginPath();
      g.moveTo(70 + w, 250);
      g.lineTo(70 + w, 60);
      g.moveTo(70 + w - 34, 96);
      g.lineTo(70 + w, 56);
      g.lineTo(70 + w + 34, 96);
      g.stroke();
    },
    [night],
  );

  const glass = night ? windowTexture("warm") : windowTexture("day");
  const sideGlass = (lit: boolean) => (night ? (lit ? windowTexture("warm") : windowTexture("off")) : windowTexture("day"));
  const cols = [-5.7, -2.3, 1.7, 5.8];
  const cladH = CLAD_Y1 - CLAD_Y0;

  return (
    <group>
      <SoftShadow position={[0.6, 0, 0.8]} size={[W * 1.55, 9 * 1.75]} opacity={night ? 0.5 : 0.42} />

      {/* ฐาน + บันได */}
      <RoundedBox args={[W + 0.6, 0.4, 9.2]} radius={0.16} smoothness={4} position={[0, 0.2, 0.2]} receiveShadow>
        <meshStandardMaterial color={SEMED.trim} {...CLAY} />
      </RoundedBox>
      <RoundedBox args={[4.6, 0.22, 1.0]} radius={0.1} smoothness={3} position={[-0.3, 0.11, 5.05]} receiveShadow>
        <meshStandardMaterial color={SEMED.trim} {...CLAY} />
      </RoundedBox>

      {/* ตัวตึก */}
      <RoundedBox args={[W, H - 0.4, 6.4]} radius={0.3} smoothness={4} position={[0, 0.4 + (H - 0.4) / 2, FRONT - 3.2]} castShadow receiveShadow>
        <meshStandardMaterial color={SEMED.body} {...CLAY} />
      </RoundedBox>
      {/* แกนบันไดสีเทาน้ำตาลด้านข้าง */}
      <RoundedBox args={[0.7, H + 0.7, 2.4]} radius={0.2} smoothness={4} position={[W / 2 + 0.2, (H + 0.7) / 2, -2.6]} castShadow receiveShadow>
        <meshStandardMaterial color={SEMED.core} {...CLAY} />
      </RoundedBox>
      {[2.2, 4.6, 7.0].map((y) => (
        <RoundedBox key={y} args={[0.12, 1.1, 0.7]} radius={0.05} smoothness={2} position={[W / 2 + 0.56, y, -2.6]}>
          <meshStandardMaterial map={sideGlass(true)} {...CLAY} roughness={0.75} />
        </RoundedBox>
      ))}

      {/* หน้าต่างด้านข้าง */}
      {sideWins.map((w, i) => (
        <group key={i} position={w.pos} rotation={[0, Math.PI / 2, 0]}>
          <mesh geometry={geo.sideWin}>
            <meshStandardMaterial color={SEMED.trim} {...CLAY} />
          </mesh>
          <mesh position={[0, 0, 0.05]} scale={[0.86, 0.78, 1]} geometry={geo.sideWin}>
            {night && w.lit ? <meshBasicMaterial map={sideGlass(true)} toneMapped={false} /> : <meshStandardMaterial map={sideGlass(false)} {...CLAY} roughness={0.75} />}
          </mesh>
          <RoundedBox args={[1.4, 0.16, 0.32]} radius={0.07} smoothness={2} position={[0, -0.46, 0.12]} castShadow>
            <meshStandardMaterial {...snow} />
          </RoundedBox>
        </group>
      ))}

      {/* โถงกระจกชั้นล่าง (สูง 2 ชั้น) */}
      <RoundedBox args={[W - 1.2, CLAD_Y0 - 0.5, 0.2]} radius={0.08} smoothness={3} position={[0, 0.4 + (CLAD_Y0 - 0.5) / 2, FRONT + 0.05]}>
        {night ? <meshBasicMaterial map={glass} toneMapped={false} /> : <meshStandardMaterial map={glass} {...CLAY} roughness={0.7} />}
      </RoundedBox>
      {/* คานพื้นชั้น 2 พาดหน้ากระจก (ฝั่งขวาของประตู) + เส้นแบ่งกระจก */}
      <RoundedBox args={[W / 2 - 1.2, 0.3, 0.3]} radius={0.1} smoothness={2} position={[W / 4 + 0.6, 2.25, FRONT + 0.2]}>
        <meshStandardMaterial color={SEMED.trim} {...CLAY} />
      </RoundedBox>
      {[-4.3, -3.4, 2.9, 4.4].map((x) => (
        <RoundedBox key={x} args={[0.08, CLAD_Y0 - 0.5, 0.1]} radius={0.03} smoothness={2} position={[x, 0.4 + (CLAD_Y0 - 0.5) / 2, FRONT + 0.18]}>
          <meshStandardMaterial color={SEMED.trim} {...CLAY} />
        </RoundedBox>
      ))}

      {/* กรอบประตูสีเหลือง */}
      <group position={[-0.3, 0, FRONT + 0.2]}>
        {[-1.15, 1.15].map((x) => (
          <RoundedBox key={x} args={[0.3, 3.2, 0.36]} radius={0.1} smoothness={3} position={[x, 0.4 + 1.6, 0]} castShadow>
            <meshStandardMaterial color={SEMED.yellow} {...CLAY} />
          </RoundedBox>
        ))}
        <RoundedBox args={[2.6, 0.3, 0.36]} radius={0.1} smoothness={3} position={[0, 3.45, 0]} castShadow>
          <meshStandardMaterial color={SEMED.yellow} {...CLAY} />
        </RoundedBox>
        <RoundedBox args={[0.08, 2.0, 0.08]} radius={0.03} smoothness={2} position={[0, 1.4, 0.06]}>
          <meshStandardMaterial color={SEMED.trim} {...CLAY} />
        </RoundedBox>
        {/* พวงหรีดคริสต์มาสเหนือประตู */}
        <mesh position={[0, 2.85, 0.26]} castShadow>
          <torusGeometry args={[0.34, 0.14, 16, 36]} />
          <meshStandardMaterial color="#4f9e6e" {...CLAY} />
        </mesh>
        <mesh position={[0, 2.55, 0.38]}>
          <sphereGeometry args={[0.12, 18, 14]} />
          <meshStandardMaterial color="#e5556a" {...CLAY} />
        </mesh>
      </group>

      {/* เสาขาวชั้นล่าง */}
      {cols.map((x) => (
        <mesh key={x} position={[x, 0.4 + (CLAD_Y0 - 0.4) / 2, CLAD_Z - 0.55]} castShadow receiveShadow>
          <cylinderGeometry args={[0.26, 0.28, CLAD_Y0 - 0.4, 24]} />
          <meshStandardMaterial color={SEMED.trim} {...CLAY} />
        </mesh>
      ))}

      {/* กระบะต้นไม้ชั้น 2 ด้านขวา */}
      <RoundedBox args={[4.6, 0.7, 1.9]} radius={0.16} smoothness={4} position={[4.05, 2.2, 3.3]} castShadow receiveShadow>
        <meshStandardMaterial color={SEMED.frame} {...CLAY} />
      </RoundedBox>

      {/* แนวพุ่มไม้ + หิมะเกาะยอด */}
      <Instances limit={shrubs.length} castShadow>
        <sphereGeometry args={[1, 20, 14]} />
        <meshStandardMaterial color={night ? "#3f6f4c" : SEMED.shrub} {...CLAY} />
        {shrubs.map((s, i) => (
          <Instance key={i} position={s.pos} scale={[s.s * 1.2, s.s, s.s * 1.1]} />
        ))}
      </Instances>
      <Instances limit={shrubs.length}>
        <sphereGeometry args={[1, 20, 12]} />
        <meshStandardMaterial {...snow} />
        {shrubs.map((s, i) => (
          <Instance key={i} position={[s.pos[0], s.pos[1] + s.s * 0.62, s.pos[2]]} scale={[s.s * 0.95, s.s * 0.38, s.s * 0.9]} />
        ))}
      </Instances>

      {/* ---------- ผนังหน้า: กรอบเบจ + ระแนงอลูมิเนียม ---------- */}
      <RoundedBox args={[W + 0.4, cladH, CLAD_Z - FRONT + 0.2]} radius={0.2} smoothness={4} position={[0, (CLAD_Y0 + CLAD_Y1) / 2, (CLAD_Z + FRONT) / 2 - 0.1]} castShadow receiveShadow>
        <meshStandardMaterial color={SEMED.frame} {...CLAY} />
      </RoundedBox>
      <mesh position={[0, (CLAD_Y0 + CLAD_Y1) / 2, CLAD_Z + 0.01]}>
        <planeGeometry args={[W - 0.3, cladH - 0.5]} />
        <meshStandardMaterial color={SEMED.finBack} {...CLAY} />
      </mesh>
      <Instances limit={fins.length} castShadow>
        <boxGeometry args={[0.1, cladH - 0.5, 0.18]} />
        <meshStandardMaterial color={SEMED.fin} {...CLAY} roughness={0.7} />
        {fins.map((x, i) => (
          <Instance key={i} position={[x, (CLAD_Y0 + CLAD_Y1) / 2, CLAD_Z + 0.1]} />
        ))}
      </Instances>
      {/* ขอบใต้กรอบระแนง (ชายคาเหนือเสา) */}
      <RoundedBox args={[W + 0.5, 0.28, CLAD_Z - FRONT + 0.5]} radius={0.1} smoothness={3} position={[0, CLAD_Y0 + 0.02, (CLAD_Z + FRONT) / 2]} castShadow>
        <meshStandardMaterial color={SEMED.trim} {...CLAY} />
      </RoundedBox>
      {/* แผงกันตกด้านบน */}
      <RoundedBox args={[W + 0.4, H - CLAD_Y1 + 0.1, 6.6 + CLAD_Z - FRONT]} radius={0.2} smoothness={4} position={[0, (CLAD_Y1 + H) / 2, (CLAD_Z - 4.2) / 2]} castShadow receiveShadow>
        <meshStandardMaterial color={SEMED.body} {...CLAY} />
      </RoundedBox>

      {/* ป้ายใบไม้เบจ + ตัวหนังสือ */}
      <group position={[-2.55, 6.55, CLAD_Z + 0.22]} rotation={[0, 0, 0.02]}>
        <mesh geometry={geo.banner} castShadow>
          <meshStandardMaterial color={SEMED.leafBeige} {...CLAY} />
        </mesh>
        <mesh position={[0.05, -0.25, 0.28]}>
          <planeGeometry args={[5.4, 3.375]} />
          <meshStandardMaterial map={bannerTex} transparent {...CLAY} emissive="#ffffff" emissiveMap={bannerTex} emissiveIntensity={night ? 0.45 : 0} />
        </mesh>
      </group>

      {/* ไฟส่องป้ายตอนกลางคืน */}
      {night && <pointLight position={[-2.5, 6.4, CLAD_Z + 2.4]} color="#ffe2b0" intensity={9} distance={7} decay={2} />}

      {/* ใบไม้เขียว */}
      <group position={[2.3, 6.0, CLAD_Z + 0.22]} scale={1.1}>
        <mesh geometry={geo.leaf} castShadow>
          <meshStandardMaterial color={SEMED.green} {...CLAY} />
        </mesh>
        <mesh position={[0.02, 0.05, 0.24]} rotation={[0, 0, -0.63]}>
          <capsuleGeometry args={[0.035, 2.5, 4, 8]} />
          <meshStandardMaterial color={SEMED.greenDark} {...CLAY} />
        </mesh>
      </group>

      {/* โลโก้ SEMed มุมขวาบน */}
      <mesh position={[4.0, 8.65, CLAD_Z + 0.3]}>
        <planeGeometry args={[4.8, 1.5]} />
        {night ? <meshBasicMaterial map={logoTex} transparent toneMapped={false} /> : <meshStandardMaterial map={logoTex} transparent {...CLAY} />}
      </mesh>
      {night && <pointLight position={[4.2, 8.7, CLAD_Z + 1.4]} color="#ffcf6a" intensity={6} distance={6} decay={2} />}

      {/* หลังคาหิมะ */}
      <RoundedBox args={[W + 0.7, 0.9, 7.0 + CLAD_Z - FRONT]} radius={0.42} smoothness={6} position={[0, H + 0.2, (CLAD_Z - 4.2) / 2]} castShadow receiveShadow>
        <meshStandardMaterial {...snow} />
      </RoundedBox>
      <RoundedBox args={[W - 1.4, 0.6, 5.6]} radius={0.28} smoothness={6} position={[0, H + 0.65, -0.6]} castShadow>
        <meshStandardMaterial {...snow} />
      </RoundedBox>
      <Instances limit={lumps.length} castShadow>
        <sphereGeometry args={[1, 24, 18]} />
        <meshStandardMaterial {...snow} />
        {lumps.map((l, i) => (
          <Instance key={i} position={l.pos} scale={[l.s * 1.25, l.s * 0.8, l.s * 1.15]} />
        ))}
      </Instances>
      <Instances limit={drips.length}>
        <capsuleGeometry args={[0.15, 1, 6, 12]} />
        <meshStandardMaterial {...snow} />
        {drips.map((d, i) => (
          <Instance key={i} position={[d.pos[0], d.pos[1] - d.h / 2, d.pos[2]]} scale={[1, d.h, 1]} rotation={[0, d.rotY, 0]} />
        ))}
      </Instances>
      <StringLights points={lights} night={night} />

      {/* สระน้ำหน้าตึก (หน้าหนาวกลายเป็นลานน้ำแข็ง) + แปลงดอกคริสต์มาส */}
      <group position={[4.4, 0, 5.2]}>
        <RoundedBox args={[3.8, 0.42, 1.6]} radius={0.16} smoothness={4} position={[0, 0.21, 0]} castShadow receiveShadow>
          <meshStandardMaterial color={SEMED.trim} {...CLAY} />
        </RoundedBox>
        <mesh position={[0, 0.43, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[3.4, 1.2]} />
          <meshStandardMaterial color={night ? "#8fb2e8" : "#bfe3f7"} roughness={0.25} metalness={0.05} emissive={night ? "#3a5590" : "#000000"} emissiveIntensity={0.4} />
        </mesh>
        {[-1.3, -0.5, 0.4, 1.2].map((x, i) => (
          <group key={i} position={[x, 0.08, 1.0]}>
            <mesh scale={[0.42, 0.26, 0.34]} castShadow>
              <sphereGeometry args={[1, 18, 12]} />
              <meshStandardMaterial color={night ? "#3f6f4c" : SEMED.shrub} {...CLAY} />
            </mesh>
            {[-0.18, 0.05, 0.2].map((dx, k) => (
              <mesh key={k} position={[dx, 0.22, (k - 1) * 0.1]} scale={[0.1, 0.06, 0.1]}>
                <sphereGeometry args={[1, 12, 8]} />
                <meshStandardMaterial color={k === 1 ? "#ffd56b" : "#e5455e"} {...CLAY} />
              </mesh>
            ))}
          </group>
        ))}
      </group>

      {/* ไฟส่องหน้าประตู */}
      <LightPool position={[-0.3, 0, 5.8]} size={7} night={night} strength={1.1} />
      {night && <pointLight position={[-0.3, 1.6, 4.4]} color={WARM} intensity={16} distance={10} decay={2} />}

      {/* เนินหิมะพอกฐาน */}
      <Mound position={[-W / 2 + 0.1, 0, 4.6]} s={1.0} night={night} />
      <Mound position={[W / 2 + 0.5, 0, 0.5]} s={1.05} night={night} stretch={1.3} />
    </group>
  );
}

/* ---------- ต้นสนพุ่มกลมซ้อนชั้น ---------- */
const PUFFS: [number, number][] = [
  [1.05, 1.3],
  [1.95, 1.08],
  [2.75, 0.86],
  [3.45, 0.64],
  [4.0, 0.42],
];

function Pine({ position, s = 1, night }: { position: V3; s?: number; night: boolean }) {
  const green = night ? "#6aa995" : "#7fbf9c";
  const greenDeep = night ? "#5f9c88" : "#6eae8c";
  const snow = snowMat(night);
  const moundMat = useMoundMaterial(night);
  return (
    <group position={position}>
      <SoftShadow position={[0.25 * s, 0, 0.2 * s]} size={[3.4 * s, 3.0 * s]} opacity={night ? 0.45 : 0.4} />
      {/* เนินหิมะพอกโคนต้น */}
      <mesh position={[0.1 * s, 0, 0.15 * s]} scale={[1.55 * s, 0.38 * s, 1.35 * s]} material={moundMat}>
        <sphereGeometry args={[1, 32, 18]} />
      </mesh>
      <group scale={s}>
        <mesh position={[0, 0.3, 0]} castShadow>
          <capsuleGeometry args={[0.2, 0.4, 6, 12]} />
          <meshStandardMaterial color="#b08463" {...CLAY} />
        </mesh>
        {PUFFS.map(([y, r], i) => (
          <group key={i}>
            <mesh position={[0, y, 0]} scale={[1, 0.72, 1]} castShadow receiveShadow>
              <sphereGeometry args={[r, 32, 24]} />
              <meshStandardMaterial color={i % 2 ? greenDeep : green} {...CLAY} />
            </mesh>
            <mesh position={[0, y + r * 0.34, 0]} scale={[1, 0.42, 1]} castShadow>
              <sphereGeometry args={[r * 0.82, 32, 18]} />
              <meshStandardMaterial {...snow} />
            </mesh>
          </group>
        ))}
        <mesh position={[0, 4.45, 0]} castShadow>
          <sphereGeometry args={[0.24, 20, 16]} />
          <meshStandardMaterial {...snow} />
        </mesh>
      </group>
    </group>
  );
}

function Cloud({ position, s = 1, speed = 0.25 }: { position: V3; s?: number; speed?: number }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (ref.current) ref.current.position.x = position[0] + Math.sin(clock.elapsedTime * speed * 0.2) * 3;
  });
  const puffs: [number, number, number, number][] = [
    [0, 0, 0, 1.6],
    [1.6, -0.2, 0.2, 1.2],
    [-1.7, -0.3, 0, 1.15],
    [0.7, 0.7, -0.2, 1.1],
    [-0.8, 0.5, 0.1, 1.0],
  ];
  return (
    <group ref={ref} position={position} scale={s}>
      {puffs.map(([x, y, z, r], i) => (
        <mesh key={i} position={[x, y, z]}>
          <sphereGeometry args={[r, 24, 18]} />
          <meshStandardMaterial color="#ffffff" emissive="#eef0ff" emissiveIntensity={0.45} {...CLAY} />
        </mesh>
      ))}
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* ลานหน้าตึก (ทางเดิน + พร็อพ + เนินหิมะ) จัดตามตำแหน่งต้นคริสต์มาส      */
/* ------------------------------------------------------------------ */

function Courtyard({ tree, front, night }: { tree: THREE.Vector3; front: THREE.Vector3; night: boolean }) {
  const stoneGeo = useMemo(() => new RoundedBoxGeometry(1, 0.14, 1, 3, 0.06), []);
  const layout = useMemo(() => {
    const { stones, inner, toTree, toFront } = buildPath(tree, front);
    const nA = new THREE.Vector3(-toTree.z, 0, toTree.x);
    const nB = new THREE.Vector3(-toFront.z, 0, toFront.x);
    const at = (base: THREE.Vector3, n: THREE.Vector3, side: number, off: number): V3 => {
      const p = base.clone().addScaledVector(n, side * off);
      return [p.x, 0, p.z];
    };
    // เสาไฟ 4 ต้น: คู่หนึ่งกลางทางเข้าตึก อีกคู่ซ้าย-ขวาของลานต้นไม้ (ไม่ขนาบโพเดียมด้านหน้า)
    const midA = DOOR.clone().lerp(inner, 0.55);
    const startB = tree.clone().addScaledVector(toFront, PLAZA_R + 0.4);
    const side = (deg: number, rad: number): V3 => {
      const a = Math.atan2(toFront.z, toFront.x) + (deg * Math.PI) / 180;
      return [tree.x + Math.cos(a) * rad, 0, tree.z + Math.sin(a) * rad];
    };
    const lamps: V3[] = [at(midA, nA, 1, 1.75), at(midA, nA, -1, 1.75), side(96, PLAZA_R + 1.5), side(-96, PLAZA_R + 1.5)];
    // แท่งลูกกวาด: ปากทางเข้าประตู + มุมหลังของลานต้นไม้
    const nearDoor = DOOR.clone().addScaledVector(toTree, 1.4);
    const canes: { p: V3; rot: number }[] = [
      { p: at(nearDoor, nA, 1, 1.35), rot: 0.4 },
      { p: at(nearDoor, nA, -1, 1.35), rot: Math.PI - 0.4 },
      { p: side(135, PLAZA_R + 1.1), rot: 0.6 },
      { p: side(-135, PLAZA_R + 1.1), rot: Math.PI - 0.6 },
    ];
    // เนินหิมะ: ขอบลานซ้าย-ขวา + กระจายทั่วไป เว้นทางเดิน
    const r = rng(41);
    const clear = (p: THREE.Vector3, gap: number) =>
      distToSegment(p, DOOR, inner) > gap && distToSegment(p, startB, front) > gap && p.distanceTo(tree) > PLAZA_R + gap;
    const mounds: { p: V3; s: number; stretch: number }[] = [];
    for (let tries = 0; mounds.length < 22 && tries < 400; tries++) {
      const edge = mounds.length < 10;
      const side = r() < 0.5 ? -1 : 1;
      const x = edge ? tree.x + side * (13 + r() * 18) : tree.x + (r() - 0.5) * 46;
      const z = edge ? tree.z - 4 + r() * 14 : 5 + r() * Math.max(4, front.z - 3);
      const p = new THREE.Vector3(x, 0, z);
      if (!clear(p, 2.4)) continue;
      if (Math.abs(x) < 9 && z < 6) continue; // ไม่ชนตึก
      mounds.push({ p: [x, 0, z], s: edge ? 1.1 + r() * 1.3 : 0.55 + r() * 0.8, stretch: 1.3 + r() * 0.8 });
    }
    return { stones, lamps, canes, mounds };
  }, [tree, front]);

  return (
    <group>
      <Instances limit={layout.stones.length} geometry={stoneGeo} receiveShadow castShadow>
        <meshStandardMaterial {...CLAY} />
        {layout.stones.map((s, i) => (
          <Instance key={i} position={s.p} scale={s.s} rotation={[0, s.rot, 0]} color={s.c} />
        ))}
      </Instances>

      {/* วงแสงอุ่นรอบต้นคริสต์มาส */}
      <LightPool position={[tree.x, 0, tree.z]} size={PLAZA_R * 3.4} night={night} strength={1.15} />
      {night && <pointLight position={[tree.x, 3.2, tree.z + 1]} color={WARM} intensity={14} distance={11} decay={1.6} />}

      {layout.lamps.map((p, i) => (
        <LampPost key={i} position={p} night={night} />
      ))}
      {layout.canes.map((c, i) => (
        <CandyCane key={i} position={c.p} rotY={c.rot} />
      ))}
      {layout.mounds.map((m, i) => (
        <Mound key={i} position={m.p} s={m.s} night={night} stretch={m.stretch} />
      ))}

      {/* รั้วไม้เตี้ยๆ สองข้างหน้าตึก */}
      <Fence from={[-8.2, 0, 6.6]} to={[-2.6, 0, 6.6]} night={night} />
      <Fence from={[2.2, 0, 6.9]} to={[8.6, 0, 6.6]} night={night} />
    </group>
  );
}

/* ------------------------------------------------------------------ */

function World({ night, treeAnchorY }: { night: boolean; treeAnchorY: number }) {
  const P = night ? PALETTE.night : PALETTE.day;
  const stage = useStage(treeAnchorY);

  return (
    <>
      <fogExp2 attach="fog" args={[P.fog, night ? 0.0095 : 0.008]} />

      <hemisphereLight args={night ? ["#aab3f0", "#5a63a8", 1.35] : ["#fff6ee", "#dfe3f7", 1.55]} />
      <directionalLight
        position={night ? [-18, 26, 14] : [-16, 24, 20]}
        intensity={night ? 0.45 : 1.05}
        color={night ? "#c8d2ff" : "#ffe8d2"}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-radius={14}
        shadow-bias={-0.0004}
        shadow-normalBias={0.04}
        shadow-camera-left={-40}
        shadow-camera-right={40}
        shadow-camera-top={30}
        shadow-camera-bottom={-26}
        shadow-camera-near={1}
        shadow-camera-far={100}
      />

      {night ? (
        <>
          <Stars radius={90} depth={30} count={1200} factor={3} saturation={0} fade speed={0.5} />
          <mesh position={[-52, 21, -78]}>
            <sphereGeometry args={[3, 32, 24]} />
            <meshBasicMaterial color="#fff2d6" fog={false} toneMapped={false} />
          </mesh>
          <sprite position={[-52, 21, -77]} scale={[16, 16, 1]}>
            <spriteMaterial map={glowTexture()} color="#ffe9c4" transparent opacity={0.35} depthWrite={false} blending={THREE.AdditiveBlending} fog={false} />
          </sprite>
        </>
      ) : (
        <>
          <Cloud position={[-24, 17, -38]} s={1.4} speed={0.3} />
          <Cloud position={[22, 19, -44]} s={1.7} speed={0.22} />
          <Cloud position={[2, 22, -60]} s={1.2} speed={0.18} />
        </>
      )}

      <SnowGround night={night} />
      <Sparkles night={night} />

      {[
        [-38, -46, 18],
        [-8, -58, 22],
        [26, -50, 19],
        [52, -44, 15],
      ].map(([x, z, r], i) => (
        <mesh key={i} position={[x, -r * 0.62, z]} receiveShadow>
          <sphereGeometry args={[r, 48, 28]} />
          <meshStandardMaterial color={P.hill} emissive={P.hill} emissiveIntensity={night ? 0.25 : 0.1} {...CLAY} roughness={1} />
        </mesh>
      ))}

      <Building position={[-19, 0, -9]} W={9} H={7.5} D={6} wall="#dfe6f6" trim="#f5f3fb" night={night} seed={3} />
      <Building position={[19, 0, -10]} W={8} H={9} D={7} wall="#e3f0e8" trim="#f6f9f4" night={night} seed={9} />
      <SemedBuilding night={night} />

      <Pine position={[-28, 0, 4]} s={1.6} night={night} />
      <Pine position={[-24, 0, 9]} s={1.1} night={night} />
      <Pine position={[-10.5, 0, 6]} s={0.9} night={night} />
      <Pine position={[11.5, 0, 6.5]} s={1} night={night} />
      <Pine position={[27, 0, 3]} s={1.7} night={night} />
      <Pine position={[31, 0, 9]} s={1.2} night={night} />
      <Pine position={[-13, 0, -14]} s={1.3} night={night} />
      <Pine position={[12, 0, -16]} s={1.4} night={night} />

      {stage && <Courtyard tree={stage.tree} front={stage.front} night={night} />}

      <ContactShadows position={[0, 0.04, 6]} scale={80} far={6} blur={3.2} opacity={night ? 0.38 : 0.3} resolution={1024} frames={1} color="#2a2f5c" />
    </>
  );
}

export default function Office3D({
  night,
  treeAnchorY = 0.81,
  paused = false,
  zoom = 1,
}: {
  night: boolean;
  treeAnchorY?: number;
  paused?: boolean;
  zoom?: number;
}) {
  const P = night ? PALETTE.night : PALETTE.day;
  return (
    <div className="absolute inset-0">
      {/* ท้องฟ้าไล่เฉด → สีหมอกที่ขอบฟ้า (ขอบฟ้าอยู่ราว 1 ใน 3 ของจอ) */}
      <div
        className="absolute inset-0 transition-colors duration-700"
        style={{ background: `linear-gradient(180deg, ${P.skyTop} 0%, ${P.skyMid} 16%, ${P.fog} 30%)` }}
      />
      <Canvas
        className="absolute! inset-0"
        frameloop={paused ? "never" : "always"}
        shadows="percentage"
        // ซูมแล้วผืนผ้าใบใหญ่ขึ้น zoom² เท่า → ลด dpr ลงตาม ให้งานวาดเท่าเดิม
        dpr={[Math.max(0.6, 1 / zoom), Math.max(0.75, 1.75 / zoom)]}
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
        camera={{ fov: 31, near: 1, far: 260, position: [CAM_POS.x, CAM_POS.y, CAM_POS.z], manual: true }}
        onCreated={({ gl }) => {
          // Neutral รักษาสีพาสเทลไม่ให้ซีดเทาเหมือน ACES
          gl.toneMapping = THREE.NeutralToneMapping;
        }}
      >
        <World night={night} treeAnchorY={treeAnchorY} />
      </Canvas>
    </div>
  );
}
