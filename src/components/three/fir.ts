import * as THREE from "three";

/** สร้างชั้นกรวย: ขอบล่างหยักเป็นกิ่ง ห้อยลงนิดๆ + สีไล่เฉด + หิมะที่ปลายกิ่ง (vertex colors) */
export function firTierGeometry(y0: number, y1: number, r: number, i: number, night: boolean, top: boolean) {
  const h = y1 - y0;
  const g = new THREE.ConeGeometry(r, h, 96, 10, false);
  g.translate(0, y0 + h / 2, 0);
  const pos = g.attributes.position as THREE.BufferAttribute;
  const n = Math.round(6 + r * 3); // จำนวนกิ่งรอบชั้น
  const dark = new THREE.Color(night ? "#2f6b58" : "#3f8a64");
  const light = new THREE.Color(night ? "#4f9a7c" : "#6cb98a");
  const snow = new THREE.Color(night ? "#dfe8fb" : "#f6faff");
  const col = new THREE.Color();
  const colors: number[] = [];
  for (let k = 0; k < pos.count; k++) {
    const x = pos.getX(k);
    const y = pos.getY(k);
    const z = pos.getZ(k);
    const th = Math.atan2(z, x) + i * 0.7;
    const t = Math.min(1, Math.max(0, (y - y0) / h));
    const sc = Math.cos(n * th);
    const rim = Math.pow(1 - t, 3);
    // เว้าเล็กน้อยตามแนวลาด + ปลายกิ่งยื่นออก/ห้อยลง
    const k1 = (1 - 0.1 * Math.sin(Math.PI * t)) * (1 + 0.06 * sc * rim);
    pos.setXYZ(k, x * k1, y - 0.22 * rim * (0.5 + 0.5 * sc) - 0.04 * Math.sin(th * 3) * rim, z * k1);
    col.copy(dark).lerp(light, Math.min(1, t * 1.3 + 0.1 * sc));
    // หิมะเกาะบนปลายกิ่ง + ยอดชั้น
    const tip = t > 0.03 && t < 0.17 && sc > 0.6;
    if (tip || (top && t > 0.85)) col.lerp(snow, tip ? 0.5 + 0.4 * Math.min(1, (sc - 0.6) * 3) : 0.8);
    colors.push(col.r, col.g, col.b);
  }
  g.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  return g;
}
