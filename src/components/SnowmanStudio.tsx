"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  Brush, Eraser, Paintbrush, Sticker, Undo2, Trash2, Wand2, X, Save, RotateCw, Loader2, Shield, Maximize2, ImagePlus,
} from "lucide-react";
import { STICKERS, STICKER_CATS, STICKER_MAP, stickerUrl, type StickerCat, type StickerDef } from "@/lib/stickers";
import { api, ApiError, loadPin, savePin } from "@/lib/client";
import { demoLayersUrl } from "@/lib/demo";
import { layersUrlOf, type SnowmanLayers } from "@/lib/layers";
import ColorWheel from "./ColorWheel";
import type { Identity, PublicSnowman } from "@/lib/types";

const W = 300;
const H = 360;
const PAINT_COLORS = [
  { c: "#1d1d24", label: "ถ่าน" },
  { c: "#f08a24", label: "แครอท" },
  { c: "#d62f43", label: "แดง" },
  { c: "#7a4a26", label: "น้ำตาล" },
  { c: "#2f86d6", label: "ฟ้า" },
];

type Tool = "snow" | "eraser" | "paint" | "sticker";
interface Placed {
  uid: number;
  type: string;
  x: number;
  y: number;
  scale: number;
  rot: number; // radian
}
interface Snapshot {
  base: ImageData;
  mask: ImageData;
  crease: ImageData;
  paint: ImageData;
  stickers: Placed[];
}

/* ================================================================== */
/* เลเยอร์หิมะชิ้นเดียว (Unified Snow Layer)                              */
/* ------------------------------------------------------------------ */
/* แปรง "พอกหิมะ" / "แกะสลัก" วาด-ลบเป็นสีขาวทึบล้วนบน mask (offscreen)    */
/* เส้นที่ลากทับกันจึงหลอมเป็นรูปทรงเดียว แล้วค่อยลงแสงเงาทั้งก้อนตอนแสดงผล */
/* ================================================================== */

function makeCanvas(scale = 1) {
  const c = document.createElement("canvas");
  c.width = Math.round(W * scale);
  c.height = Math.round(H * scale);
  return c;
}

/** ความละเอียดของชั้นแสงเงาที่ต้องเบลอ (ครึ่งหนึ่งพอ เพราะเบลออยู่แล้ว แต่เร็วขึ้นราว 4 เท่า) */
const FX = 0.5;
/** ความละเอียดรูปที่บันทึก (เท่าของกระดาน 300x360) */
const EXPORT_SCALE = 2;

let filterSupport: boolean | null = null;
function canFilter() {
  if (filterSupport === null) {
    const ctx = makeCanvas().getContext("2d")!;
    ctx.filter = "blur(2px)";
    filterSupport = ctx.filter === "blur(2px)";
  }
  return filterSupport;
}

/**
 * เบลอภาพ src ลง dst (ย่อ/ขยายให้พอดี dst) — radius เป็นพิกเซลของ dst
 * ใช้ ctx.filter ถ้ามี ไม่งั้นย่อ-ขยายแทน รองรับ Safari รุ่นเก่า
 */
const smallCache = new Map<string, HTMLCanvasElement>();
function blurInto(dst: HTMLCanvasElement, src: HTMLCanvasElement, radius: number) {
  const d = dst.getContext("2d")!;
  const dw = dst.width, dh = dst.height;
  d.clearRect(0, 0, dw, dh);
  if (canFilter()) {
    d.filter = `blur(${radius}px)`;
    d.drawImage(src, 0, 0, dw, dh);
    d.filter = "none";
    return dst;
  }
  const f = Math.max(1, radius / 1.5);
  const sw = Math.max(1, Math.round(dw / f));
  const sh = Math.max(1, Math.round(dh / f));
  const key = `${sw}x${sh}`;
  let small = smallCache.get(key);
  if (!small) {
    small = document.createElement("canvas");
    small.width = sw;
    small.height = sh;
    smallCache.set(key, small);
  }
  const s = small.getContext("2d")!;
  s.clearRect(0, 0, sw, sh);
  s.imageSmoothingQuality = "high";
  s.drawImage(src, 0, 0, sw, sh);
  d.imageSmoothingQuality = "high";
  d.drawImage(small, 0, 0, dw, dh);
  return dst;
}

let grain: HTMLCanvasElement | null = null;
/** เกล็ดหิมะละเอียดๆ ให้ผิวดูเป็นเนื้อดินปั้น */
function grainCanvas() {
  if (grain) return grain;
  grain = makeCanvas();
  const g = grain.getContext("2d")!;
  for (let i = 0; i < 1400; i++) {
    const v = Math.random();
    g.fillStyle = v > 0.55 ? "rgba(255,255,255,0.85)" : "rgba(170,198,232,0.35)";
    g.fillRect(Math.random() * W, Math.random() * H, v > 0.95 ? 2 : 1, v > 0.95 ? 2 : 1);
  }
  return grain;
}

/**
 * ลงแสงเงาจาก mask ทั้งก้อน:
 * 1) เงาฟุ้งด้านนอกสีฟ้าอ่อน  2) เนื้อขาวนวล  3) เงาฟ้า #dbeafe ด้านล่างของทุกส่วนนูน
 * 4) ไฮไลต์ขาวด้านบน  5) ขอบมนรอบตัว  6) เกล็ดละเอียด  (3-6 ใช้ composite source-atop ให้อยู่ในรูปทรงเท่านั้น)
 */
function renderSnow(
  out: CanvasRenderingContext2D,
  mask: HTMLCanvasElement,
  crease: HTMLCanvasElement,
  tmp: [HTMLCanvasElement, HTMLCanvasElement],
) {
  // a, b เป็นผืนครึ่งความละเอียด (FX): ทำงานเบลอทั้งหมดบนผืนเล็ก แล้วขยายกลับตอนวาดลง out
  const [a, b] = tmp;
  const aw = a.width, ah = a.height, k = aw / W;
  out.clearRect(0, 0, W, H);

  // ชั้นสีที่เกิดเฉพาะ "นอก mask ที่ถูกเลื่อน" แล้วเบลอ → ไปตกที่ขอบด้านตรงข้ามของทุกส่วนนูน
  const edgeLayer = (color: string, dx: number, dy: number, blur: number) => {
    const ac = a.getContext("2d")!;
    ac.globalCompositeOperation = "source-over";
    ac.clearRect(0, 0, aw, ah);
    ac.fillStyle = color;
    ac.fillRect(0, 0, aw, ah);
    ac.globalCompositeOperation = "destination-out";
    ac.drawImage(mask, dx * k, dy * k, aw, ah);
    ac.globalCompositeOperation = "source-over";
    blurInto(b, a, blur * k);
    return b;
  };

  // 1) เงาฟุ้งด้านนอก
  out.save();
  out.shadowColor = "rgba(118,160,214,0.5)";
  out.shadowBlur = 14;
  out.shadowOffsetY = 6;
  out.drawImage(mask, 0, 0);
  out.restore();

  out.save();
  out.globalCompositeOperation = "source-atop";
  // 2) เนื้อหิมะขาวนวล (ไล่จากขาวด้านบนเป็นฟ้าจางด้านล่างทั้งภาพ)
  const base = out.createLinearGradient(0, 0, 0, H);
  base.addColorStop(0, "#ffffff");
  base.addColorStop(1, "#eef5fe");
  out.fillStyle = base;
  out.fillRect(0, 0, W, H);
  // 3) เงาฟ้าอ่อนด้านล่าง: กว้างๆ #dbeafe + แนบขอบเข้มขึ้นนิด
  out.globalAlpha = 1;
  out.drawImage(edgeLayer("#dbeafe", 0, -16, 12), 0, 0, W, H);
  out.globalAlpha = 0.7;
  out.drawImage(edgeLayer("#bcd3f1", 0, -5, 4), 0, 0, W, H);
  // 4) ไฮไลต์ขาวสว่างด้านบน-ซ้าย
  out.globalAlpha = 0.95;
  out.drawImage(edgeLayer("#ffffff", -3, 9, 7), 0, 0, W, H);
  // 5) ขอบมนรอบตัว (นุ่มเหมือนดินปั้น)
  out.globalAlpha = 0.45;
  out.drawImage(edgeLayer("#cfe0f6", 0, 0, 3), 0, 0, W, H);
  // 6) ร่องสลัก (เช่น ลายกล้าม) เป็นเงาฟ้านุ่มๆ + ขอบสว่างใต้ร่อง ให้ดูกดลงไปในเนื้อหิมะ
  out.globalAlpha = 0.55;
  out.drawImage(blurInto(a, crease, 2.2 * k), 0, 1.5, W, H);
  out.globalAlpha = 0.9;
  out.drawImage(crease, 0, 0);
  // 7) เกล็ดละเอียด
  out.globalAlpha = 0.6;
  out.drawImage(grainCanvas(), 0, 0);
  out.restore();
}

/* ================================================================== */
/* โครงหิมะสำเร็จรูป                                                    */
/* ================================================================== */

type Shape =
  | { k: "c"; x: number; y: number; r: number }
  | { k: "e"; x: number; y: number; rx: number; ry: number; rot?: number }
  | { k: "l"; pts: [number, number][]; w: number }
  | { k: "p"; pts: [number, number][]; round: number };
type Preset = { shapes: Shape[]; head: [number, number, number]; body: [number, number, number]; details?: (p: CanvasRenderingContext2D) => void };

const mirror = (s: Shape): Shape => {
  const m = (x: number) => W - x;
  if (s.k === "c") return { ...s, x: m(s.x) };
  if (s.k === "e") return { ...s, x: m(s.x), rot: -(s.rot ?? 0) };
  return { ...s, pts: s.pts.map(([x, y]) => [m(x), y] as [number, number]) };
};
const both = (s: Shape[]) => [...s, ...s.map(mirror)];

type PresetId = "two" | "three" | "bear" | "cat" | "muscle" | "penguin" | "rabbit" | "reindeer" | "santa" | "lying" | "heart" | "desk";
const PRESETS: Record<PresetId, Preset> = {
  two: {
    shapes: [{ k: "c", x: 150, y: 262, r: 80 }, { k: "c", x: 150, y: 140, r: 56 }],
    head: [150, 140, 56],
    body: [150, 262, 80],
  },
  three: {
    shapes: [{ k: "c", x: 150, y: 286, r: 66 }, { k: "c", x: 150, y: 188, r: 50 }, { k: "c", x: 150, y: 112, r: 38 }],
    head: [150, 112, 38],
    body: [150, 188, 50],
  },
  bear: {
    shapes: [
      { k: "e", x: 150, y: 272, rx: 78, ry: 72 },
      { k: "c", x: 150, y: 154, r: 56 },
      ...both([
        { k: "c", x: 106, y: 108, r: 21 }, // หูกลม
        { k: "e", x: 112, y: 338, rx: 30, ry: 15 }, // เท้า
        { k: "e", x: 82, y: 250, rx: 20, ry: 30, rot: 0.5 }, // แขน
      ]),
    ],
    head: [150, 154, 56],
    body: [150, 272, 76],
  },
  cat: {
    shapes: [
      { k: "e", x: 150, y: 274, rx: 74, ry: 70 },
      { k: "c", x: 150, y: 156, r: 56 },
      ...both([
        { k: "p", pts: [[104, 128], [106, 78], [142, 106]], round: 12 }, // หูแหลม
        { k: "e", x: 114, y: 338, rx: 26, ry: 14 },
      ]),
      { k: "l", pts: [[212, 312], [244, 296], [256, 262], [246, 232]], w: 20 }, // หาง
    ],
    head: [150, 156, 56],
    body: [150, 274, 72],
  },
  muscle: {
    shapes: [
      { k: "e", x: 150, y: 292, rx: 62, ry: 56 }, // พุง
      { k: "e", x: 150, y: 232, rx: 80, ry: 52 }, // อก
      { k: "c", x: 150, y: 150, r: 42 },
      ...both([
        { k: "c", x: 108, y: 200, r: 30 }, // ไหล่
        { k: "l", pts: [[96, 206], [62, 186]], w: 32 }, // ต้นแขน
        { k: "c", x: 66, y: 178, r: 27 }, // ลูกหนู
        { k: "l", pts: [[58, 186], [66, 122]], w: 26 }, // แขนท่อนล่าง (เบ่งขึ้น)
        { k: "c", x: 68, y: 112, r: 21 }, // กำปั้น
      ]),
    ],
    head: [150, 150, 42],
    body: [150, 236, 72],
    // ลายกล้าม: สลักเป็นร่องลงในเนื้อหิมะ (อยู่กับเลเยอร์หิมะ เปลี่ยนโครงแล้วหายไปด้วย ลบด้วยยางลบได้)
    details: (p) => {
      p.save();
      p.strokeStyle = "#a9c4ea";
      p.lineWidth = 2.5;
      p.lineCap = "round";
      p.beginPath();
      p.moveTo(150, 208);
      p.lineTo(150, 252);
      p.moveTo(110, 246);
      p.quadraticCurveTo(130, 258, 148, 246);
      p.moveTo(190, 246);
      p.quadraticCurveTo(170, 258, 152, 246);
      for (const y of [270, 288, 306]) {
        p.moveTo(132, y);
        p.quadraticCurveTo(140, y + 5, 147, y);
        p.moveTo(168, y);
        p.quadraticCurveTo(160, y + 5, 153, y);
      }
      p.stroke();
      p.restore();
    },
  },
  penguin: {
    shapes: [
      { k: "e", x: 150, y: 252, rx: 78, ry: 92 }, // ตัวทรงไข่
      { k: "c", x: 150, y: 140, r: 50 },
      ...both([
        { k: "e", x: 80, y: 240, rx: 16, ry: 46, rot: 0.45 }, // ปีก
        { k: "e", x: 124, y: 342, rx: 26, ry: 11 }, // เท้า
      ]),
    ],
    head: [150, 140, 50],
    body: [150, 258, 76],
    details: (p) =>
      carve(p, (c) => {
        c.ellipse(150, 266, 50, 68, 0, 0, Math.PI * 2);
      }),
  },
  rabbit: {
    shapes: [
      { k: "e", x: 150, y: 272, rx: 74, ry: 70 },
      { k: "c", x: 150, y: 160, r: 52 },
      ...both([
        { k: "e", x: 124, y: 74, rx: 15, ry: 46, rot: -0.18 }, // หูยาว
        { k: "e", x: 116, y: 338, rx: 28, ry: 13 },
      ]),
      { k: "c", x: 222, y: 304, r: 18 }, // หางปุย
    ],
    head: [150, 160, 52],
    body: [150, 272, 72],
    details: (p) =>
      carve(p, (c) => {
        c.ellipse(124, 78, 6, 30, -0.18, 0, Math.PI * 2);
        c.moveTo(182, 78);
        c.ellipse(176, 78, 6, 30, 0.18, 0, Math.PI * 2);
      }),
  },
  reindeer: {
    shapes: [
      { k: "e", x: 150, y: 278, rx: 72, ry: 64 },
      { k: "c", x: 150, y: 168, r: 50 },
      { k: "e", x: 150, y: 202, rx: 28, ry: 19 }, // ปาก/จมูกยื่น
      ...both([
        { k: "e", x: 96, y: 150, rx: 22, ry: 10, rot: -0.4 }, // หู
        { k: "l", pts: [[130, 126], [120, 88], [102, 62]], w: 10 }, // เขาหิมะ
        { k: "l", pts: [[121, 92], [142, 68]], w: 9 },
        { k: "e", x: 116, y: 340, rx: 26, ry: 12 },
      ]),
    ],
    head: [150, 168, 50],
    body: [150, 278, 66],
    details: (p) =>
      carve(p, (c) => {
        c.ellipse(150, 202, 26, 17, 0, Math.PI * 0.1, Math.PI * 0.9);
      }),
  },
  santa: {
    shapes: [
      { k: "e", x: 150, y: 262, rx: 100, ry: 84 }, // พุงพลุ้ย
      { k: "c", x: 150, y: 130, r: 46 },
      ...both([
        { k: "e", x: 56, y: 232, rx: 18, ry: 34, rot: 0.3 },
        { k: "e", x: 112, y: 342, rx: 30, ry: 13 },
      ]),
    ],
    head: [150, 130, 46],
    body: [150, 262, 84],
    details: (p) =>
      carve(p, (c) => {
        // เข็มขัด + หัวเข็มขัด
        c.moveTo(54, 252);
        c.quadraticCurveTo(150, 288, 246, 252);
        c.moveTo(56, 272);
        c.quadraticCurveTo(150, 308, 244, 272);
        c.rect(134, 268, 32, 24);
        // สะดือ
        c.moveTo(154, 236);
        c.arc(150, 236, 4, 0, Math.PI * 2);
      }),
  },
  lying: {
    shapes: [
      { k: "e", x: 172, y: 302, rx: 104, ry: 46 }, // ตัวนอนเหยียด
      { k: "c", x: 66, y: 270, r: 42 },
      { k: "l", pts: [[150, 272], [204, 252]], w: 22 }, // แขนพาดพุง
      { k: "e", x: 270, y: 320, rx: 14, ry: 26, rot: -0.3 }, // เท้า
      { k: "e", x: 252, y: 330, rx: 13, ry: 22, rot: -0.1 },
    ],
    head: [66, 270, 42],
    body: [172, 302, 46],
  },
  heart: {
    shapes: [
      { k: "c", x: 112, y: 200, r: 52 },
      { k: "c", x: 188, y: 200, r: 52 },
      { k: "p", pts: [[66, 226], [234, 226], [150, 318]], round: 34 },
      { k: "c", x: 150, y: 122, r: 42 },
      ...both([{ k: "e", x: 126, y: 338, rx: 20, ry: 9 }]),
    ],
    head: [150, 122, 42],
    body: [150, 236, 70],
    details: (p) =>
      carve(p, (c) => {
        c.moveTo(150, 168);
        c.lineTo(150, 186);
      }),
  },
  desk: {
    shapes: [
      { k: "c", x: 150, y: 204, r: 58 },
      { k: "c", x: 150, y: 112, r: 44 },
      { k: "p", pts: [[34, 250], [266, 250], [266, 290], [34, 290]], round: 16 }, // โต๊ะหิมะ
      ...both([
        { k: "l", pts: [[104, 214], [88, 250]], w: 22 }, // แขนวางบนโต๊ะ
        { k: "l", pts: [[54, 292], [54, 344]], w: 14 }, // ขาโต๊ะ
      ]),
    ],
    head: [150, 112, 44],
    body: [150, 204, 56],
    details: (p) =>
      carve(p, (c) => {
        c.moveTo(40, 262);
        c.lineTo(260, 262);
        c.rect(190, 268, 54, 16);
        c.moveTo(210, 276);
        c.lineTo(224, 276);
      }),
  },
};

const PRESET_BUTTONS: { id: PresetId | "eared"; label: string; title?: string }[] = [
  { id: "two", label: "⛄ 2 ก้อน" },
  { id: "three", label: "☃️ 3 ก้อน" },
  { id: "eared", label: "🐱 แมว/หมี", title: "กดซ้ำเพื่อสลับหูแมว/หูหมี" },
  { id: "muscle", label: "💪 กล้ามโต" },
  { id: "penguin", label: "🐧 เพนกวิน" },
  { id: "rabbit", label: "🐰 กระต่าย" },
  { id: "reindeer", label: "🦌 เรนเดียร์" },
  { id: "santa", label: "🎅 พุงพลุ้ย" },
  { id: "lying", label: "😴 นอนเล่น" },
  { id: "heart", label: "💗 หัวใจ" },
  { id: "desk", label: "💻 นั่งทำงาน" },
];

/* ================================================================== */
/* สติกเกอร์รูปภาพ (อัปโหลดเอง)                                          */
/* ================================================================== */

type PhotoFrame = "circle" | "polaroid" | "none";
const PHOTO_FRAMES: { id: PhotoFrame; label: string }[] = [
  { id: "circle", label: "⚪ วงกลม" },
  { id: "polaroid", label: "🖼️ โพลารอยด์" },
  { id: "none", label: "▭ ไม่มีกรอบ" },
];
/** สติกเกอร์รูปที่อัปในเซสชันนี้ (อยู่นอก state เพื่อให้ export/โหลดรูปหาเจอ) */
const PHOTO_MAP: Record<string, StickerDef> = {};
let photoSeq = 1;
const defOf = (type: string): StickerDef | undefined => STICKER_MAP[type] ?? PHOTO_MAP[type];

async function makePhotoSticker(file: File, frame: PhotoFrame): Promise<StickerDef> {
  if (!file.type.startsWith("image/")) throw new Error("ไฟล์นี้ไม่ใช่รูปภาพ");
  if (file.size > 15 * 1024 * 1024) throw new Error("รูปใหญ่เกิน 15MB");
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = () => rej(new Error("เปิดรูปนี้ไม่ได้ (ลองเป็น JPG/PNG)"));
      i.src = url;
    });
    const iw = img.naturalWidth, ih = img.naturalHeight;
    const c = document.createElement("canvas");
    const ctx = c.getContext("2d")!;
    /** วาดแบบ cover ลงกรอบ (ตัดตรงกลาง) */
    const cover = (x: number, y: number, w: number, h: number) => {
      const s = Math.max(w / iw, h / ih);
      const sw = w / s, sh = h / s;
      ctx.drawImage(img, (iw - sw) / 2, (ih - sh) / 2, sw, sh, x, y, w, h);
    };
    if (frame === "circle") {
      c.width = c.height = 440;
      ctx.scale(2, 2);
      ctx.save();
      ctx.beginPath();
      ctx.arc(110, 110, 98, 0, Math.PI * 2);
      ctx.clip();
      cover(12, 12, 196, 196);
      ctx.restore();
      ctx.lineWidth = 10;
      ctx.strokeStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(110, 110, 100, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#cfdcef";
      ctx.beginPath();
      ctx.arc(110, 110, 106, 0, Math.PI * 2);
      ctx.stroke();
    } else if (frame === "polaroid") {
      c.width = 400;
      c.height = 472;
      ctx.scale(2, 2);
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.roundRect(4, 4, 192, 228, 8);
      ctx.fill();
      ctx.strokeStyle = "#dbe4f2";
      ctx.lineWidth = 2;
      ctx.stroke();
      cover(16, 16, 168, 168);
      // ตัวอักษรใต้รูป
      ctx.fillStyle = "#c8243a";
      ctx.font = "bold 18px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("♥ Merry Xmas ♥", 100, 214);
    } else {
      const s = Math.min(1, 480 / Math.max(iw, ih));
      c.width = Math.max(1, Math.round(iw * s));
      c.height = Math.max(1, Math.round(ih * s));
      ctx.beginPath();
      ctx.roundRect(0, 0, c.width, c.height, 14);
      ctx.clip();
      ctx.drawImage(img, 0, 0, c.width, c.height);
    }
    // ขนาดเริ่มต้นบนกระดาน 300x360 ราว 120px (ย่อขยายเองได้)
    const w = 120;
    const def: StickerDef = {
      id: `photo_${photoSeq++}`,
      label: "รูปของฉัน",
      w,
      h: Math.round((w * c.height) / c.width),
      svg: "",
      src: c.toDataURL("image/png"),
    };
    PHOTO_MAP[def.id] = def;
    return def;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** ปากกาสลักร่องลงเนื้อหิมะ (ใช้ใน details ของโครง) */
function carve(p: CanvasRenderingContext2D, draw: (p: CanvasRenderingContext2D) => void) {
  p.save();
  p.strokeStyle = "#a9c4ea";
  p.lineWidth = 2.5;
  p.lineCap = "round";
  p.lineJoin = "round";
  p.beginPath();
  draw(p);
  p.stroke();
  p.restore();
}

function drawShapes(ctx: CanvasRenderingContext2D, shapes: Shape[]) {
  ctx.save();
  ctx.fillStyle = "#FFFFFF";
  ctx.strokeStyle = "#FFFFFF";
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const s of shapes) {
    ctx.beginPath();
    if (s.k === "c") {
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    } else if (s.k === "e") {
      ctx.ellipse(s.x, s.y, s.rx, s.ry, s.rot ?? 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (s.k === "l") {
      ctx.lineWidth = s.w;
      ctx.moveTo(...s.pts[0]);
      if (s.pts.length === 4) ctx.bezierCurveTo(...s.pts[1], ...s.pts[2], ...s.pts[3]);
      else s.pts.slice(1).forEach((pt) => ctx.lineTo(...pt));
      ctx.stroke();
    } else {
      ctx.lineWidth = s.round;
      ctx.moveTo(...s.pts[0]);
      s.pts.slice(1).forEach((pt) => ctx.lineTo(...pt));
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }
  ctx.restore();
}

/* ================================================================== */

let uidSeq = 1;
const imgCache = new Map<string, HTMLImageElement>();
function loadStickerImg(def: StickerDef): Promise<HTMLImageElement> {
  const hit = imgCache.get(def.id);
  if (hit?.complete) return Promise.resolve(hit);
  return new Promise((resolve, reject) => {
    const img = hit ?? new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    if (!hit) {
      img.src = stickerUrl(def);
      imgCache.set(def.id, img);
    }
  });
}

interface Props {
  identity: Identity;
  onClose: () => void;
  onCreated: () => void;
  onIdentityChange: (i: Identity) => void;
  /** แก้ไขตุ๊กตาตัวเดิม (โหลดรูปเดิมมาเป็นเลเยอร์ล่างสุด) */
  editing?: PublicSnowman | null;
}

type Drag =
  | { mode: "move"; uid: number; dx: number; dy: number }
  | { mode: "scale"; uid: number; startDist: number; scale0: number }
  | { mode: "rotate"; uid: number; startAngle: number; rot0: number };

export default function SnowmanStudio({ identity, onClose, onCreated, onIdentityChange, editing = null }: Props) {
  /** รูปเดิมของตุ๊กตา (โหมดแก้ไข) — ยางลบลบได้ ปั้น/วาด/แปะทับได้ */
  const baseRef = useRef<HTMLCanvasElement>(null);
  const snowRef = useRef<HTMLCanvasElement>(null);
  /** มีการแก้รูปหรือยัง (ถ้าแก้แค่ชื่อ/คำอธิษฐาน จะไม่อัปโหลดรูปใหม่) */
  const dirty = useRef(false);
  const paintRef = useRef<HTMLCanvasElement>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const maskRef = useRef<HTMLCanvasElement | null>(null);
  /** ร่องสลักบนเนื้อหิมะ (ลายกล้ามของโครงสำเร็จรูป) */
  const creaseRef = useRef<HTMLCanvasElement | null>(null);
  const tmpRef = useRef<[HTMLCanvasElement, HTMLCanvasElement] | null>(null);
  const rafRef = useRef(0);
  const undoStack = useRef<Snapshot[]>([]);
  const drawing = useRef<{ lastX: number; lastY: number } | null>(null);
  const dragging = useRef<Drag | null>(null);
  const earToggle = useRef(false);

  const [tool, setToolState] = useState<Tool>("snow");
  const [snowSize, setSnowSize] = useState(22);
  const [paintSize, setPaintSize] = useState(5);
  const [paintColor, setPaintColor] = useState(PAINT_COLORS[0].c);
  const [wheelOpen, setWheelOpen] = useState(false);
  const [stickers, setStickers] = useState<Placed[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [undoCount, setUndoCount] = useState(0);
  /** วงแปรงตามเมาส์ — ขยับผ่าน DOM ตรงๆ (setState ทุก pointermove ทำให้ทั้งสตูดิโอ re-render) */
  const cursorRef = useRef<HTMLDivElement>(null);
  const setHover = (p: { x: number; y: number } | null) => {
    const el = cursorRef.current;
    if (!el) return;
    if (!p) {
      el.style.display = "none";
      return;
    }
    el.style.display = "block";
    el.style.left = `${p.x}px`;
    el.style.top = `${p.y}px`;
  };

  const [snowmanName, setSnowmanName] = useState(editing?.snowman_name ?? "");
  const [wish, setWish] = useState(editing?.wish_message ?? "");
  const [pin, setPin] = useState("");
  /** โหมดแก้ไข: PIN ใหม่ (เว้นว่าง = ใช้ PIN เดิม) */
  const [newPin, setNewPin] = useState("");
  const [name, setName] = useState(identity.name);
  const [dept, setDept] = useState(identity.dept);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [trayCat, setTrayCat] = useState<StickerCat | "photo">("hat");
  const [photos, setPhotos] = useState<StickerDef[]>([]);
  const [photoFrame, setPhotoFrame] = useState<PhotoFrame>("circle");
  const [photoBusy, setPhotoBusy] = useState(false);
  const photoInput = useRef<HTMLInputElement>(null);

  const ctxOf = (c: HTMLCanvasElement | null) => c?.getContext("2d", { willReadFrequently: true }) ?? null;
  const mask = () => {
    if (!maskRef.current) maskRef.current = makeCanvas();
    return maskRef.current;
  };
  // mask/crease ถูกวาดซ้ำทุกเฟรมตอนลากแปรง → ใช้ context ปกติ (GPU) อ่านพิกเซลแค่ตอนกด undo/บันทึก
  const maskCtx = () => mask().getContext("2d")!;
  const crease = () => {
    if (!creaseRef.current) creaseRef.current = makeCanvas();
    return creaseRef.current;
  };
  const creaseCtx = () => crease().getContext("2d")!;

  /** วาดเลเยอร์หิมะใหม่ (รวบเป็นครั้งเดียวต่อเฟรม) */
  const redrawSnow = useCallback(() => {
    cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(() => {
      const out = snowRef.current?.getContext("2d");
      if (!out) return;
      if (!tmpRef.current) tmpRef.current = [makeCanvas(FX), makeCanvas(FX)];
      if (!maskRef.current) maskRef.current = makeCanvas();
      if (!creaseRef.current) creaseRef.current = makeCanvas();
      renderSnow(out, maskRef.current, creaseRef.current, tmpRef.current);
    });
  }, []);

  useEffect(() => {
    setPin(loadPin());
    STICKERS.forEach((s) => void loadStickerImg(s));
    return () => cancelAnimationFrame(rafRef.current);
  }, []);

  // โหมดแก้ไข: ถ้ามีไฟล์ชิ้นส่วน → หิมะ+พู่กันลงเลเยอร์ล่าง สติกเกอร์/รูปที่อัปกลับมาเป็นชิ้นที่ลากได้
  // ตุ๊กตารุ่นเก่า (ไม่มีไฟล์ชิ้นส่วน) → วาดรูปเดิมทั้งภาพลงเลเยอร์ล่างสุด
  useEffect(() => {
    if (!editing) return;
    let live = true;
    const loadImage = (src: string) =>
      new Promise<HTMLImageElement>((res, rej) => {
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.onload = () => res(img);
        img.onerror = rej;
        img.src = src;
      });
    const flat = () =>
      loadImage(editing.image_url).then(
        (img) => live && ctxOf(baseRef.current)?.drawImage(img, 0, 0, W, H),
        () => live && setError("โหลดรูปเดิมไม่สำเร็จ ปั้นใหม่ทับได้เลย หรือแก้แค่ชื่อ/คำอธิษฐานก็ได้"),
      );
    const fromLayers = async () => {
      const lu = demoLayersUrl(editing.image_url) ?? layersUrlOf(editing.image_url);
      if (!lu) return false;
      const r = await fetch(lu).catch(() => null);
      if (!r?.ok) return false;
      const L = (await r.json().catch(() => null)) as SnowmanLayers | null;
      if (L?.v !== 1) return false;
      const under = await loadImage(L.under);
      if (!live) return true;
      // รูปที่อัปแปะ → สร้างเป็นสติกเกอร์รูปใหม่ในเซสชันนี้ (ใส่ในถาด "รูปของฉัน" ด้วย)
      const idMap: Record<string, string> = {};
      const defs: StickerDef[] = [];
      for (const [k, p] of Object.entries(L.photos ?? {})) {
        const def: StickerDef = { id: `photo_${photoSeq++}`, label: "รูปของฉัน", w: p.w, h: p.h, svg: "", src: p.src };
        PHOTO_MAP[def.id] = def;
        idMap[k] = def.id;
        defs.push(def);
      }
      ctxOf(baseRef.current)?.drawImage(under, 0, 0, W, H);
      setPhotos((list) => [...list, ...defs]);
      setStickers(
        L.stickers
          .map((p) => ({ uid: uidSeq++, type: idMap[p.type] ?? p.type, x: p.x, y: p.y, scale: p.scale, rot: p.rot }))
          .filter((p) => defOf(p.type)),
      );
      return true;
    };
    fromLayers()
      .catch(() => false)
      .then((ok) => {
        if (!ok && live) void flat();
      });
    return () => {
      live = false;
    };
    // โหลดครั้งเดียวตอนเปิด (หน้าหลัก poll ทุก 8 วิ object เปลี่ยนตลอด ห้ามวาดทับงานที่กำลังแก้)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editing?.id]);

  const stickersRef = useRef(stickers);
  stickersRef.current = stickers;
  const selectedRef = useRef(selected);
  selectedRef.current = selected;

  const setTool = (t: Tool) => {
    setToolState(t);
    if (t !== "sticker") setSelected(null);
  };

  const pushUndo = useCallback(() => {
    const p = ctxOf(paintRef.current);
    if (!p) return;
    dirty.current = true;
    undoStack.current.push({
      base: ctxOf(baseRef.current)!.getImageData(0, 0, W, H),
      mask: maskCtx().getImageData(0, 0, W, H),
      crease: creaseCtx().getImageData(0, 0, W, H),
      paint: p.getImageData(0, 0, W, H),
      stickers: stickersRef.current.map((x) => ({ ...x })),
    });
    if (undoStack.current.length > 30) undoStack.current.shift();
    setUndoCount(undoStack.current.length);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const undo = () => {
    const snap = undoStack.current.pop();
    setUndoCount(undoStack.current.length);
    if (!snap) return;
    ctxOf(baseRef.current)?.putImageData(snap.base, 0, 0);
    maskCtx().putImageData(snap.mask, 0, 0);
    creaseCtx().putImageData(snap.crease, 0, 0);
    ctxOf(paintRef.current)?.putImageData(snap.paint, 0, 0);
    setStickers(snap.stickers);
    setSelected(null);
    redrawSnow();
  };

  const clearAll = (record = true) => {
    if (record) pushUndo();
    ctxOf(baseRef.current)?.clearRect(0, 0, W, H);
    maskCtx().clearRect(0, 0, W, H);
    creaseCtx().clearRect(0, 0, W, H);
    ctxOf(paintRef.current)?.clearRect(0, 0, W, H);
    setStickers([]);
    setSelected(null);
    redrawSnow();
  };

  /** วางโครงสำเร็จรูป: แทนที่เลเยอร์หิมะเดิม (ลายพู่กัน/สติกเกอร์ยังอยู่ ย้อนกลับได้) */
  const placePreset = (id: PresetId, record = true) => {
    if (record) pushUndo();
    const m = maskCtx();
    m.clearRect(0, 0, W, H);
    drawShapes(m, PRESETS[id].shapes);
    const c = creaseCtx();
    c.clearRect(0, 0, W, H);
    PRESETS[id].details?.(c);
    redrawSnow();
  };
  const placeEared = () => {
    earToggle.current = !earToggle.current;
    placePreset(earToggle.current ? "cat" : "bear");
  };

  // ---------- พิกัดบนกระดาน ----------
  const toBoard = (e: { clientX: number; clientY: number }) => {
    const rect = boardRef.current!.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) * W) / rect.width,
      y: ((e.clientY - rect.top) * H) / rect.height,
    };
  };

  // ---------- วาด ----------
  const strokeTo = (x: number, y: number) => {
    const last = drawing.current;
    if (!last) return;
    if (tool === "snow" || tool === "eraser") {
      // วาด/ลบเป็นสีขาวทึบล้วนบน mask: เส้นทับกันหลอมเป็นก้อนเดียว
      const targets =
        tool === "snow" ? [maskCtx()] : [maskCtx(), creaseCtx(), ctxOf(paintRef.current), ctxOf(baseRef.current)];
      for (const ctx of targets) {
        if (!ctx) continue;
        ctx.save();
        ctx.globalCompositeOperation = tool === "eraser" ? "destination-out" : "source-over";
        ctx.strokeStyle = "#FFFFFF";
        ctx.fillStyle = "#FFFFFF";
        ctx.lineWidth = snowSize * 2;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.beginPath();
        ctx.moveTo(last.lastX, last.lastY);
        ctx.lineTo(x + 0.01, y + 0.01);
        ctx.stroke();
        ctx.restore();
      }
      redrawSnow();
    } else if (tool === "paint") {
      const ctx = ctxOf(paintRef.current);
      if (!ctx) return;
      ctx.strokeStyle = paintColor;
      ctx.lineWidth = paintSize;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(last.lastX, last.lastY);
      ctx.lineTo(x + 0.01, y + 0.01);
      ctx.stroke();
    }
    drawing.current = { lastX: x, lastY: y };
  };

  const onBoardDown = (e: React.PointerEvent) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    if (tool === "sticker") {
      setSelected(null);
      return;
    }
    e.preventDefault();
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    pushUndo();
    const { x, y } = toBoard(e);
    drawing.current = { lastX: x - 0.01, lastY: y };
    strokeTo(x, y);
  };
  const onBoardMove = (e: React.PointerEvent) => {
    const { x, y } = toBoard(e);
    if (tool !== "sticker") setHover({ x, y });
    if (drawing.current) strokeTo(x, y);
  };
  const onBoardUp = () => {
    drawing.current = null;
  };

  // ---------- สติกเกอร์ ----------
  const addSticker = (type: string, x = W / 2, y = H / 2, scale = 1, rot = 0, record = true) => {
    if (record) pushUndo();
    const p: Placed = { uid: uidSeq++, type, x, y, scale, rot };
    setStickers((s) => [...s, p]);
    return p.uid;
  };

  const onStickerDown = (e: React.PointerEvent, p: Placed) => {
    e.stopPropagation();
    e.preventDefault();
    setToolState("sticker");
    setSelected(p.uid);
    pushUndo();
    const { x, y } = toBoard(e);
    dragging.current = { mode: "move", uid: p.uid, dx: x - p.x, dy: y - p.y };
  };

  const onScaleDown = (e: React.PointerEvent, p: Placed) => {
    e.stopPropagation();
    e.preventDefault();
    pushUndo();
    const { x, y } = toBoard(e);
    dragging.current = { mode: "scale", uid: p.uid, startDist: Math.max(4, Math.hypot(x - p.x, y - p.y)), scale0: p.scale };
  };
  const onRotateDown = (e: React.PointerEvent, p: Placed) => {
    e.stopPropagation();
    e.preventDefault();
    pushUndo();
    const { x, y } = toBoard(e);
    dragging.current = { mode: "rotate", uid: p.uid, startAngle: Math.atan2(y - p.y, x - p.x), rot0: p.rot };
  };

  useEffect(() => {
    const move = (e: PointerEvent) => {
      const d = dragging.current;
      if (!d || !boardRef.current) return;
      const { x, y } = toBoard(e);
      setStickers((list) =>
        list.map((p) => {
          if (p.uid !== d.uid) return p;
          if (d.mode === "move") return { ...p, x: Math.min(W, Math.max(0, x - d.dx)), y: Math.min(H, Math.max(0, y - d.dy)) };
          if (d.mode === "scale") {
            const dist = Math.hypot(x - p.x, y - p.y);
            return { ...p, scale: Math.min(3, Math.max(0.3, (d.scale0 * dist) / d.startDist)) };
          }
          let rot = d.rot0 + (Math.atan2(y - p.y, x - p.x) - d.startAngle);
          // ดูดเข้าแนวตรงเมื่อหมุนใกล้ 0°/90°/180°
          const snap = Math.round(rot / (Math.PI / 2)) * (Math.PI / 2);
          if (Math.abs(rot - snap) < 0.07) rot = snap;
          return { ...p, rot };
        }),
      );
    };
    const up = () => (dragging.current = null);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const updateSelected = (patch: Partial<Placed>) =>
    setStickers((list) => list.map((p) => (p.uid === selected ? { ...p, ...patch } : p)));
  const deleteSticker = (uid: number | null) => {
    if (uid == null) return;
    pushUndo();
    setStickers((list) => list.filter((p) => p.uid !== uid));
    setSelected(null);
  };

  // ปุ่ม Delete / Backspace ลบสติกเกอร์ที่เลือก (ยกเว้นตอนพิมพ์ในช่องกรอก)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (selectedRef.current == null) return;
      const t = e.target as HTMLElement;
      if (t.tagName === "INPUT" || t.tagName === "TEXTAREA") return;
      if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        deleteSticker(selectedRef.current);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---------- ให้ซานต้าเสกให้ ----------
  const santaMagic = () => {
    pushUndo();
    clearAll(false);
    const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
    const id = pick<PresetId>(["two", "three", "two", "three", "bear", "cat", "muscle", "penguin", "rabbit", "reindeer", "santa", "lying", "heart", "desk"]);
    placePreset(id, false);
    const [hx, hy, hr] = PRESETS[id].head;
    const body = PRESETS[id].body;
    const wiggle = () => (Math.random() - 0.5) * 0.35;

    // ปากยิ้มด้วยถ่าน + กระดุม
    const p = ctxOf(paintRef.current);
    if (p) {
      p.fillStyle = "#1d1d24";
      for (let i = -2; i <= 2; i++) {
        p.beginPath();
        p.arc(hx + i * hr * 0.17, hy + hr * 0.42 - Math.abs(i) * hr * 0.05, hr * 0.06, 0, Math.PI * 2);
        p.fill();
      }
      if (id !== "muscle" && id !== "desk" && id !== "penguin")
        for (let i = 0; i < 3; i++) {
          p.beginPath();
          p.arc(body[0], body[1] - body[2] * 0.45 + i * body[2] * 0.38, body[2] * 0.08, 0, Math.PI * 2);
          p.fill();
        }
    }

    const eared = id === "bear" || id === "cat" || id === "rabbit" || id === "reindeer";
    // ความกว้างหมวกเทียบรัศมีหัว (หมวกทรงแคบไม่ต้องขยายเท่าหมวกปีกกว้าง)
    const HAT_W: Record<string, number> = { antlers: 2.6, party_hat: 1.2, nurse_cap: 1.5, top_hat: 1.7, crown: 1.6, chef_hat: 1.7, bow_head: 1.4, cat_ears: 2.0, grad_cap: 2.1, cap: 2.2 };
    const hat = eared
      ? pick(["helmet", "santa_hat", "crown", "party_hat", "bow_head"])
      : pick(["santa_hat", "beanie", "antlers", "helmet", "top_hat", "crown", "party_hat", "chef_hat", "cap", "grad_cap", "nurse_cap", "bow_head", "cat_ears"]);
    if (!eared || Math.random() < 0.4) {
      const hatScale = (hr * (HAT_W[hat] ?? 2.0)) / STICKER_MAP[hat].w;
      const hatBottom = hy - hr * (hat === "antlers" ? 0.6 : 0.42);
      addSticker(hat, hx + hr * 0.05, hatBottom - (STICKER_MAP[hat].h * hatScale) / 2, hatScale, wiggle() * 0.6, false);
    }
    const eyes = pick(["cartoon_eyes", "cartoon_eyes", "sunglasses", "round_glasses", "heart_eyes", "star_eyes", "sleepy_eyes"]);
    addSticker(eyes, hx, hy - hr * 0.12, (hr * 1.45) / STICKER_MAP[eyes].w, wiggle() * 0.3, false);
    addSticker("carrot_nose", hx + hr * 0.38, hy + hr * 0.14, (hr * 1.1) / 58, wiggle() * 0.4, false);
    // ของที่ปาก (บางครั้ง): หนวด / หน้ากากอนามัย / อมน้ำแข็ง
    if (Math.random() < 0.35) {
      const m = pick(["mustache", "medical_mask", "ice_mouth"]);
      const [k, dy] = m === "mustache" ? [1.15, 0.3] : m === "medical_mask" ? [1.55, 0.36] : [0.85, 0.42];
      addSticker(m, hx, hy + hr * dy, (hr * k) / STICKER_MAP[m].w, wiggle() * 0.2, false);
    }
    // คอ: ผ้าพันคอเป็นหลัก บางครั้งเป็นหูกระต่าย / หูฟังหมอ / พวงมาลัย / สร้อย / เหรียญ
    const neck = Math.random() < 0.6 ? "scarf" : pick(["bow_tie", "stethoscope", "garland", "pearls", "medal"]);
    if (neck === "scarf") addSticker("scarf", hx, hy + hr * 1.02, (hr * 2.3) / 120, wiggle() * 0.3, false);
    else if (neck === "bow_tie") addSticker("bow_tie", hx, hy + hr * 1.05, (hr * 1.1) / 60, 0, false);
    else {
      const k = (hr * (neck === "medal" ? 0.9 : 1.7)) / STICKER_MAP[neck].w;
      addSticker(neck, hx, hy + hr * 0.92 + (STICKER_MAP[neck].h * k) / 2, k, 0, false);
    }
    if (id === "desk") addSticker(pick(["laptop", "keyboard"]), 150, 236, 0.85, 0, false);
    if (Math.random() < 0.5) addSticker(pick(["cheeks", "eyebrows"]), hx, hy + (Math.random() < 0.5 ? hr * 0.2 : -hr * 0.42), (hr * 1.5) / 90, 0, false);
    const extras = [
      "coffee_mug", "gift_box", "keyboard", "necktie", "ice_shield", "bell", "star", "lunchbox", "name_badge",
      "smartphone", "bubble_tea", "candy_cane", "thermometer", "clipboard", "balloon", "microphone", "snowball",
      "heart", "holly", "mini_tree", "gingerbread", "ornament",
    ]
      .sort(() => Math.random() - 0.5)
      .slice(0, id === "muscle" ? 1 : 1 + Math.floor(Math.random() * 2));
    extras.forEach((ex, i) => {
      if (ex === "necktie") addSticker(ex, hx, hy + hr * 1.2 + (STICKER_MAP.necktie.h * 0.8) / 2, 0.8, 0, false);
      else
        addSticker(ex, i === 0 ? body[0] - body[2] * 0.95 : body[0] + body[2] * 0.95, body[1] - body[2] * 0.1, 0.85, wiggle(), false);
    });
    // ประกายรอบหัว (บางครั้ง)
    if (Math.random() < 0.3) {
      const fx = pick(["sparkles", "snowflake", "heart", "star"]);
      addSticker(fx, hx + hr * 1.35, hy - hr * 0.9, 0.55, wiggle(), false);
    }
    setSelected(null);
    setToolState("sticker");
  };

  // ---------- บันทึก ----------
  const hasShield = stickers.some((s) => defOf(s.type)?.shield);

  /** รูปเดิม + หิมะ + พู่กัน (ยังไม่มีสติกเกอร์) ที่ 2 เท่าของกระดาน */
  const renderUnder = () => {
    // วาดเลเยอร์หิมะสดๆ อีกรอบ ให้แน่ใจว่าไม่ค้างเฟรม
    if (!tmpRef.current) tmpRef.current = [makeCanvas(FX), makeCanvas(FX)];
    const snow = makeCanvas();
    renderSnow(snow.getContext("2d")!, mask(), crease(), tmpRef.current);
    const out = makeCanvas(EXPORT_SCALE);
    const ctx = out.getContext("2d")!;
    ctx.scale(EXPORT_SCALE, EXPORT_SCALE);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(baseRef.current!, 0, 0, W, H);
    ctx.drawImage(snow, 0, 0);
    ctx.drawImage(paintRef.current!, 0, 0);
    return { out, ctx };
  };

  /** ไฟล์ชิ้นส่วนไว้เปิดแก้ไขทีหลัง (สติกเกอร์/รูปที่อัป ยังลากได้) */
  const exportLayers = async (): Promise<Blob | null> => {
    try {
      const webpUrl = (c: HTMLCanvasElement) => {
        const u = c.toDataURL("image/webp", 0.85);
        return u.startsWith("data:image/webp") ? u : c.toDataURL("image/png");
      };
      const photos: SnowmanLayers["photos"] = {};
      for (const p of stickers) {
        const def = PHOTO_MAP[p.type];
        if (!def || photos[p.type]) continue;
        const img = await loadStickerImg(def);
        const c = document.createElement("canvas");
        c.width = img.naturalWidth;
        c.height = img.naturalHeight;
        c.getContext("2d")!.drawImage(img, 0, 0);
        photos[p.type] = { w: def.w, h: def.h, src: webpUrl(c) };
      }
      const layers: SnowmanLayers = {
        v: 1,
        under: webpUrl(renderUnder().out),
        stickers: stickers.map(({ type, x, y, scale, rot }) => ({ type, x, y, scale, rot })),
        photos,
      };
      const blob = new Blob([JSON.stringify(layers)], { type: "application/json" });
      return blob.size <= 3 * 1024 * 1024 ? blob : null;
    } catch {
      return null; // เก็บชิ้นส่วนไม่ได้ก็แค่แก้ไขทีหลังเป็นภาพแบน ไม่ขวางการบันทึก
    }
  };

  const exportBlob = async (): Promise<Blob> => {
    // บันทึกที่ 2 เท่าของกระดาน: สติกเกอร์ SVG/รูปที่อัปจะคมเวลาดูใกล้ๆ
    const { out, ctx } = renderUnder();
    for (const p of stickers) {
      const def = defOf(p.type);
      if (!def) continue;
      const img = await loadStickerImg(def);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.scale(p.scale, p.scale);
      ctx.drawImage(img, -def.w / 2, -def.h / 2, def.w, def.h);
      ctx.restore();
    }
    const toBlob = (type: string, q?: number) => new Promise<Blob | null>((res) => out.toBlob(res, type, q));
    const webp = await toBlob("image/webp", 0.82);
    if (webp && webp.type === "image/webp") return webp;
    const png = await toBlob("image/png");
    if (!png) throw new Error("export failed");
    return png;
  };

  const isCanvasEmpty = () => {
    const s = maskCtx().getImageData(0, 0, W, H).data;
    const p = ctxOf(paintRef.current)!.getImageData(0, 0, W, H).data;
    const b = ctxOf(baseRef.current)!.getImageData(0, 0, W, H).data;
    for (let i = 3; i < s.length; i += 16) if (s[i] > 0 || p[i] > 0 || b[i] > 0) return false;
    return stickers.length === 0;
  };

  const saveEdit = async () => {
    if (!editing) return;
    setError(null);
    if (!snowmanName.trim()) return setError("ตั้งชื่อให้ตุ๊กตาหิมะก่อนนะ");
    if (!wish.trim()) return setError("เขียนคำอธิษฐานสักนิดนะ");
    if (dirty.current && isCanvasEmpty()) return setError("ลบจนไม่เหลืออะไรเลย ลองปั้นใหม่หรือกดย้อนกลับนะ");
    if (newPin && !/^\d{4}$/.test(newPin)) return setError("PIN ใหม่ต้องเป็นตัวเลข 4 หลัก (หรือเว้นว่างไว้ถ้าไม่เปลี่ยน)");
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append("player_uuid", identity.uuid);
      fd.append("pin_code", pin);
      fd.append("snowman_name", snowmanName.trim());
      fd.append("wish_message", wish.trim());
      if (newPin) fd.append("new_pin", newPin);
      if (dirty.current) {
        const blob = await exportBlob();
        fd.append("image", blob, blob.type === "image/webp" ? "snowman.webp" : "snowman.png");
        const layers = await exportLayers();
        if (layers) fd.append("layers", layers, "layers.json");
      }
      await api(`/api/snowmen/${editing.id}`, { method: "PATCH", body: fd });
      if (newPin) savePin(newPin);
      onCreated();
    } catch (e) {
      setError(
        e instanceof ApiError
          ? e.message
          : e instanceof DOMException && e.name === "SecurityError"
            ? "บันทึกรูปไม่ได้เพราะรูปเดิมโหลดข้ามโดเมน กด 'ล้างทั้งหมด' แล้วปั้นใหม่นะ"
            : "บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง",
      );
    } finally {
      setSaving(false);
    }
  };

  const save = async () => {
    if (editing) return saveEdit();
    setError(null);
    if (!name.trim() || !dept.trim()) return setError("ใส่ชื่อเล่นและแผนกก่อนนะ");
    if (!snowmanName.trim()) return setError("ตั้งชื่อให้ตุ๊กตาหิมะก่อนนะ");
    if (!wish.trim()) return setError("เขียนคำอธิษฐานสักนิดนะ");
    if (!/^\d{4}$/.test(pin)) return setError("ตั้ง PIN เป็นตัวเลข 4 หลัก");
    if (isCanvasEmpty()) return setError("ยังไม่ได้ปั้นอะไรเลย ลองกด 'ให้ซานต้าเสกให้' ดูสิ");
    setSaving(true);
    try {
      const nextId = { ...identity, name: name.trim(), dept: dept.trim() };
      onIdentityChange(nextId);
      const blob = await exportBlob();
      const fd = new FormData();
      fd.append("image", blob, blob.type === "image/webp" ? "snowman.webp" : "snowman.png");
      fd.append("owner_uuid", nextId.uuid);
      fd.append("owner_name", nextId.name);
      fd.append("department", nextId.dept);
      fd.append("snowman_name", snowmanName.trim());
      fd.append("wish_message", wish.trim());
      fd.append("pin_code", pin);
      fd.append("has_shield", String(hasShield));
      const layers = await exportLayers();
      if (layers) fd.append("layers", layers, "layers.json");
      await api("/api/snowmen", { method: "POST", body: fd });
      savePin(pin);
      onCreated();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง");
    } finally {
      setSaving(false);
    }
  };

  const sel = stickers.find((s) => s.uid === selected) ?? null;
  const selDef = sel ? (defOf(sel.type) ?? null) : null;

  const toolBtn = (t: Tool, icon: React.ReactNode, label: string) => (
    <button
      key={t}
      onClick={() => setTool(t)}
      className={`flex flex-col items-center gap-0.5 rounded-xl px-2 py-1.5 text-[11px] font-medium transition ${
        tool === t ? "bg-[var(--berry)] text-white shadow-md" : "bg-white/70 text-slate-700 hover:bg-white"
      }`}
    >
      {icon}
      {label}
    </button>
  );

  const handle = "absolute flex h-7 w-7 touch-none items-center justify-center rounded-full border-2 border-white shadow-md";

  return (
    <motion.div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-[#0b1430]/80 p-2 sm:p-4"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      <motion.div
        initial={{ y: 30, scale: 0.97 }}
        animate={{ y: 0, scale: 1 }}
        className="frost relative flex max-h-full w-full max-w-5xl flex-col overflow-hidden rounded-3xl"
      >
        <div className="flex items-center justify-between border-b border-white/50 px-5 py-3">
          <h2 className="font-display text-xl text-[var(--ink)]">
            {editing ? `✏️ แก้ไข "${editing.snowman_name}"` : "☃️ สตูดิโอปั้นตุ๊กตาหิมะ"}
          </h2>
          <button onClick={onClose} className="rounded-full p-1.5 text-slate-600 hover:bg-white/70" aria-label="ปิด">
            <X size={20} />
          </button>
        </div>

        <div className="grid flex-1 gap-4 overflow-y-auto p-4 md:grid-cols-[1fr_300px_1fr] md:gap-5 md:p-5">
          {/* ---- เครื่องมือ ---- */}
          <div className="order-2 flex flex-col gap-3 md:order-1">
            <div className="grid grid-cols-4 gap-1.5">
              {toolBtn("snow", <Brush size={18} />, "พอกหิมะ")}
              {toolBtn("eraser", <Eraser size={18} />, "แกะสลัก")}
              {toolBtn("paint", <Paintbrush size={18} />, "พู่กัน")}
              {toolBtn("sticker", <Sticker size={18} />, "สติกเกอร์")}
            </div>

            {(tool === "snow" || tool === "eraser") && (
              <label className="panel-label">
                ขนาดหัวแปรง: {snowSize}px
                <input type="range" min={6} max={50} value={snowSize} onChange={(e) => setSnowSize(+e.target.value)} />
              </label>
            )}
            {tool === "paint" && (
              <>
                <div className="flex flex-wrap gap-2">
                  {PAINT_COLORS.map((p) => (
                    <button
                      key={p.c}
                      title={p.label}
                      onClick={() => setPaintColor(p.c)}
                      className={`h-8 w-8 rounded-full border-2 transition ${
                        paintColor === p.c ? "scale-110 border-[var(--ink)]" : "border-white"
                      }`}
                      style={{ background: p.c }}
                    />
                  ))}
                  <button
                    title="เลือกสีเองจากวงล้อสี"
                    aria-label="วงล้อสี"
                    aria-expanded={wheelOpen}
                    onClick={() => setWheelOpen((o) => !o)}
                    className={`relative h-8 w-8 rounded-full border-2 transition ${
                      wheelOpen || !PAINT_COLORS.some((p) => p.c === paintColor) ? "scale-110 border-[var(--ink)]" : "border-white"
                    }`}
                    style={{ background: "conic-gradient(#f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00)" }}
                  >
                    {!PAINT_COLORS.some((p) => p.c === paintColor) && (
                      <span className="absolute inset-[7px] rounded-full border border-white" style={{ background: paintColor }} />
                    )}
                  </button>
                </div>
                {wheelOpen && (
                  <div className="rounded-2xl bg-white/80 p-3">
                    <ColorWheel value={paintColor} onChange={setPaintColor} />
                  </div>
                )}
                <label className="panel-label">
                  ขนาดเส้น: {paintSize}px
                  <input type="range" min={2} max={20} value={paintSize} onChange={(e) => setPaintSize(+e.target.value)} />
                </label>
              </>
            )}

            <div>
              <p className="mb-1.5 text-xs font-medium text-slate-600">วางโครงหิมะสำเร็จรูป</p>
              <div className="grid grid-cols-3 gap-1.5">
                {PRESET_BUTTONS.map((b) => (
                  <button
                    key={b.id}
                    className="btn-soft justify-center px-1 py-1.5 text-xs"
                    title={b.title}
                    onClick={() => (b.id === "eared" ? placeEared() : placePreset(b.id))}
                  >
                    {b.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <button className="btn-soft" onClick={undo} disabled={undoCount === 0}>
                <Undo2 size={15} /> ย้อนกลับ
              </button>
              <button className="btn-soft" onClick={() => clearAll()}>
                <Trash2 size={15} /> ล้างทั้งหมด
              </button>
            </div>
            <button
              onClick={santaMagic}
              className="flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[var(--berry)] to-[#ff7a59] px-4 py-3 font-display text-white shadow-lg transition hover:brightness-110 active:scale-[.98]"
            >
              <Wand2 size={18} /> ให้ซานต้าเสกให้!
            </button>

            {sel && selDef && (
              <div className="rounded-2xl bg-white/70 p-3 text-sm">
                <div className="mb-2 flex items-center justify-between font-medium">
                  <span>{selDef.label}</span>
                  <button onClick={() => deleteSticker(sel.uid)} className="text-[var(--berry)]" aria-label="ลบสติกเกอร์">
                    <Trash2 size={16} />
                  </button>
                </div>
                <label className="panel-label">
                  ขนาด {Math.round(sel.scale * 100)}%
                  <input
                    type="range" min={30} max={300} value={Math.round(sel.scale * 100)}
                    onChange={(e) => updateSelected({ scale: +e.target.value / 100 })}
                  />
                </label>
                <label className="panel-label">
                  หมุน {Math.round((sel.rot * 180) / Math.PI)}°
                  <input
                    type="range" min={-180} max={180} value={Math.round((sel.rot * 180) / Math.PI)}
                    onChange={(e) => updateSelected({ rot: (+e.target.value * Math.PI) / 180 })}
                  />
                </label>
              </div>
            )}
          </div>

          {/* ---- กระดานปั้น ---- */}
          <div className="order-1 flex flex-col items-center gap-2 md:order-2">
            {/* กรอบนอกไม่ตัดขอบ ให้ปุ่มจัดการสติกเกอร์ยื่นออกนอกกระดานได้ */}
            <div className="relative" style={{ width: W, height: H }}>
              <div
                ref={boardRef}
                className="checker absolute inset-0 touch-none select-none overflow-hidden rounded-2xl shadow-inner ring-2 ring-white"
                style={{ cursor: tool === "sticker" ? "default" : "none" }}
                onPointerDown={onBoardDown}
                onPointerMove={onBoardMove}
                onPointerUp={onBoardUp}
                onPointerLeave={() => {
                  onBoardUp();
                  setHover(null);
                }}
              >
                <canvas ref={baseRef} width={W} height={H} className="absolute inset-0" />
                <canvas ref={snowRef} width={W} height={H} className="absolute inset-0" />
                <canvas ref={paintRef} width={W} height={H} className="absolute inset-0" />
                {stickers.map((p) => {
                  const def = defOf(p.type);
                  if (!def) return null;
                  return (
                    <div
                      key={p.uid}
                      onPointerDown={(e) => onStickerDown(e, p)}
                      className="absolute"
                      style={{
                        left: p.x,
                        top: p.y,
                        width: def.w,
                        height: def.h,
                        transform: `translate(-50%,-50%) rotate(${p.rot}rad) scale(${p.scale})`,
                        cursor: "move",
                        pointerEvents: tool === "sticker" ? "auto" : "none",
                      }}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={stickerUrl(def)} alt={def.label} draggable={false} className="h-full w-full" />
                    </div>
                  );
                })}

                {/* วงแปรงตามเมาส์ */}
                {tool !== "sticker" && (
                  <div
                    ref={cursorRef}
                    className="pointer-events-none absolute rounded-full"
                    style={{
                      display: "none",
                      width: (tool === "paint" ? paintSize : snowSize * 2),
                      height: (tool === "paint" ? paintSize : snowSize * 2),
                      transform: "translate(-50%,-50%)",
                      border: tool === "eraser" ? "2px dashed #e05570" : "2px solid rgba(47,134,214,0.7)",
                      background: tool === "snow" ? "rgba(255,255,255,0.35)" : undefined,
                    }}
                  />
                )}
              </div>

              {/* กรอบ Bounding Box + ปุ่มจัดการ (ขนาดปุ่มคงที่ ไม่ย่อขยายตามสติกเกอร์) */}
              {sel && selDef && tool === "sticker" && (
                <div
                  className="pointer-events-none absolute z-10"
                  style={{
                    left: sel.x,
                    top: sel.y,
                    width: selDef.w * sel.scale + 14,
                    height: selDef.h * sel.scale + 14,
                    transform: `translate(-50%,-50%) rotate(${sel.rot}rad)`,
                  }}
                >
                  <div className="absolute inset-0 rounded-md border-2 border-dashed border-[var(--berry)] bg-white/5" />
                  {/* ก้านหมุน */}
                  <div className="absolute left-1/2 -top-6 h-6 w-0.5 -translate-x-1/2 bg-[var(--berry)]" />
                  <button
                    onPointerDown={(e) => onRotateDown(e, sel)}
                    className={`${handle} pointer-events-auto left-1/2 -top-[2.6rem] -translate-x-1/2 bg-sky-500 text-white`}
                    style={{ cursor: "grab" }}
                    aria-label="หมุน"
                    title="ลากเพื่อหมุน"
                  >
                    <RotateCw size={14} />
                  </button>
                  {/* ย่อ-ขยาย */}
                  <button
                    onPointerDown={(e) => onScaleDown(e, sel)}
                    className={`${handle} pointer-events-auto -bottom-3.5 -right-3.5 bg-[var(--berry)] text-white`}
                    style={{ cursor: "nwse-resize" }}
                    aria-label="ย่อขยาย"
                    title="ลากเพื่อย่อ-ขยาย"
                  >
                    <Maximize2 size={13} />
                  </button>
                  <button
                    onPointerDown={(e) => onScaleDown(e, sel)}
                    className={`${handle} pointer-events-auto -bottom-3.5 -left-3.5 bg-[var(--berry)] text-white`}
                    style={{ cursor: "nesw-resize" }}
                    aria-label="ย่อขยาย"
                    title="ลากเพื่อย่อ-ขยาย"
                  >
                    <Maximize2 size={13} className="-scale-x-100" />
                  </button>
                  {/* ลบ */}
                  <button
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      e.preventDefault();
                      deleteSticker(sel.uid);
                    }}
                    className={`${handle} pointer-events-auto -right-3.5 -top-3.5 bg-slate-700 text-white`}
                    aria-label="ลบสติกเกอร์"
                    title="ลบ (Delete)"
                  >
                    <X size={14} />
                  </button>
                </div>
              )}
            </div>
            <p className="text-center text-xs text-slate-600">
              {tool === "sticker"
                ? stickers.length === 0
                  ? "👉 กดเลือกไอเทมจากถาดไอเทม แล้วมันจะมาอยู่กลางกระดาน"
                  : sel
                    ? "ลากไอเทมเพื่อย้าย · ปุ่มฟ้า = หมุน · ปุ่มแดง = ย่อขยาย · ✕ = ลบ"
                    : "แตะ/คลิกไอเทมบนกระดานเพื่อเลือก แล้วลากย้ายได้เลย"
                : tool === "snow"
                  ? "ลากเพื่อพอกหิมะ เส้นที่ทับกันจะหลอมเป็นก้อนเดียว"
                  : "ลากนิ้ว/เมาส์บนกระดาน"}
            </p>
            {editing && (
              <p className="rounded-xl bg-white/70 px-3 py-1.5 text-center text-xs text-slate-600">
                สติกเกอร์และรูปที่แปะไว้ ลากย้าย/ย่อขยายได้ (ตุ๊กตาที่ปั้นก่อนมีระบบนี้จะเป็นภาพเดียว) · หิมะกับเส้นพู่กันใช้ "แกะสลัก" ลบได้ · หรือ "ล้างทั้งหมด" เพื่อปั้นใหม่
              </p>
            )}
            {hasShield && !editing && (
              <p className="flex items-center gap-1 rounded-full bg-sky-100 px-3 py-1 text-xs font-medium text-sky-800">
                <Shield size={13} /> มีโล่! กันการโจมตีครั้งแรกได้ 100%
              </p>
            )}
            {hasShield && editing && !editing.has_shield && (
              <p className="rounded-full bg-amber-100 px-3 py-1 text-center text-xs font-medium text-amber-800">
                🛡️ โล่ได้เฉพาะตอนปั้นครั้งแรก (ใช้โล่สำรองจากซานต้าแทนได้)
              </p>
            )}
          </div>

          {/* ---- ถาดสติกเกอร์ + ฟอร์ม ---- */}
          <div className="order-3 flex flex-col gap-3">
            <div>
              <p className="mb-1.5 text-sm font-medium text-slate-700">ถาดไอเทม (คลิกเพื่อวางกลางกระดาน)</p>
              <div className="mb-1.5 flex flex-wrap gap-1">
                {[...STICKER_CATS, { id: "photo" as const, label: "📷 รูปของฉัน" }].map((c) => (
                  <button
                    key={c.id}
                    onClick={() => setTrayCat(c.id)}
                    className={`rounded-full px-2.5 py-1 text-xs font-medium transition ${
                      trayCat === c.id ? "bg-[var(--ink)] text-white" : "bg-white/70 text-slate-600 hover:bg-white"
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
              {trayCat === "photo" && (
                <div className="mb-1.5 flex flex-col gap-1.5 rounded-xl bg-white/60 p-2">
                  <div className="flex flex-wrap gap-1">
                    {PHOTO_FRAMES.map((f) => (
                      <button
                        key={f.id}
                        onClick={() => setPhotoFrame(f.id)}
                        className={`rounded-lg px-2 py-1 text-xs transition ${
                          photoFrame === f.id ? "bg-[var(--berry)] text-white" : "bg-white text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                  <input
                    ref={photoInput}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      e.target.value = "";
                      if (!file) return;
                      setPhotoBusy(true);
                      setError(null);
                      try {
                        const def = await makePhotoSticker(file, photoFrame);
                        setPhotos((list) => [...list, def]);
                        const uid = addSticker(def.id, W / 2, H / 2);
                        setToolState("sticker");
                        setSelected(uid);
                      } catch (err) {
                        setError(err instanceof Error ? err.message : "อัปรูปไม่สำเร็จ");
                      } finally {
                        setPhotoBusy(false);
                      }
                    }}
                  />
                  <button className="btn-soft justify-center py-2 text-sm" disabled={photoBusy} onClick={() => photoInput.current?.click()}>
                    {photoBusy ? <Loader2 size={15} className="animate-spin" /> : <ImagePlus size={15} />} อัปรูปมาแปะ
                  </button>
                  <p className="text-[11px] leading-snug text-slate-500">
                    รูปจะแปะบนตุ๊กตาให้ทุกคนในบริษัทเห็น ใช้รูปที่สุภาพนะ · กลับมาแก้ไขทีหลังยังลากย้าย/ย่อขยายได้
                  </p>
                </div>
              )}
              <div className="grid max-h-56 grid-cols-5 gap-1.5 overflow-y-auto pr-0.5">
                {(trayCat === "photo" ? photos : STICKERS.filter((s) => s.cat === trayCat)).map((s) => (
                  <button
                    key={s.id}
                    title={s.label + (s.shield ? " (ได้โล่)" : "")}
                    onClick={() => {
                      // วางกลาง Canvas แล้วสลับเข้าโหมดจัดการสติกเกอร์ พร้อมเลือกไว้ทันที
                      const uid = addSticker(s.id, W / 2, H / 2);
                      setToolState("sticker");
                      setSelected(uid);
                    }}
                    className="relative flex aspect-square items-center justify-center rounded-xl bg-white/80 p-1.5 transition hover:-translate-y-0.5 hover:bg-white hover:shadow"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={stickerUrl(s)} alt={s.label} className="max-h-full max-w-full" />
                    {s.shield && <span className="absolute -right-1 -top-1 text-[11px]">🛡️</span>}
                  </button>
                ))}
              </div>
            </div>

            {!editing && (
            <div className="grid grid-cols-2 gap-2">
              <input className="field" placeholder="ชื่อเล่นคุณ" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} />
              <input className="field" placeholder="แผนก" value={dept} maxLength={40} onChange={(e) => setDept(e.target.value)} />
            </div>
            )}
            <input className="field" placeholder="ตั้งชื่อตุ๊กตาหิมะ" value={snowmanName} maxLength={40} onChange={(e) => setSnowmanName(e.target.value)} />
            <textarea
              className="field min-h-20 resize-none"
              placeholder="คำอธิษฐานปีใหม่ของคุณ ✨"
              value={wish}
              maxLength={280}
              onChange={(e) => setWish(e.target.value)}
            />
            {!editing && (
            <label className="text-xs text-slate-600">
              PIN 4 หลัก (ใช้กู้ชีพตุ๊กตาจากเครื่องอื่น อย่าลืมนะ!)
              <input
                className="field mt-1 tracking-[0.5em]"
                inputMode="numeric"
                maxLength={4}
                placeholder="••••"
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
              />
            </label>
            )}
            {editing && (
              <label className="text-xs text-slate-600">
                🔑 เปลี่ยน PIN ใหม่ (เว้นว่างไว้ = ใช้ PIN เดิม)
                <input
                  className="field mt-1 tracking-[0.5em]"
                  inputMode="numeric"
                  maxLength={4}
                  placeholder="••••"
                  value={newPin}
                  onChange={(e) => setNewPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
                />
              </label>
            )}
            {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
            <button
              onClick={save}
              disabled={saving}
              className="flex items-center justify-center gap-2 rounded-2xl bg-[var(--pine)] px-4 py-3 font-display text-white shadow-lg transition hover:brightness-110 disabled:opacity-60"
            >
              {saving ? <Loader2 className="animate-spin" size={18} /> : <Save size={18} />}
              {saving
                ? editing
                  ? "กำลังบันทึก..."
                  : "กำลังพาไปยืนหน้าตึก..."
                : editing
                  ? "บันทึกการแก้ไข"
                  : "บันทึก & วางที่ลานหน้าตึก"}
            </button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
