import type { Identity } from "./types";
import { demoApi, isDemo } from "./demo";

const IDENTITY_KEY = "osv_identity";
const PIN_KEY = "osv_pin";
const NIGHT_KEY = "osv_night";

export function uuidv4(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    try {
      return crypto.randomUUID();
    } catch {
      /* http ที่ไม่ใช่ localhost ใช้ randomUUID ไม่ได้ → ใช้วิธีด้านล่าง */
    }
  }
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

export function loadIdentity(): Identity | null {
  try {
    const raw = localStorage.getItem(IDENTITY_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as Identity;
    return v.uuid && v.name ? v : null;
  } catch {
    return null;
  }
}

export function saveIdentity(i: Identity) {
  localStorage.setItem(IDENTITY_KEY, JSON.stringify(i));
}

export function loadPin(): string {
  return localStorage.getItem(PIN_KEY) ?? "";
}

export function savePin(pin: string) {
  localStorage.setItem(PIN_KEY, pin);
}

export function loadNight(): boolean {
  const v = localStorage.getItem(NIGHT_KEY);
  if (v !== null) return v === "1";
  const h = new Date().getHours();
  return h >= 18 || h < 6;
}

export function saveNight(night: boolean) {
  localStorage.setItem(NIGHT_KEY, night ? "1" : "0");
}

// ตุ๊กตาที่กดหัวใจให้ "วันนี้" (ตามเวลาไทย) เก็บไว้ในเครื่อง เพื่อสลับปุ่มเป็น "ยกเลิกหัวใจ"
const LIKED_KEY = "osv_liked";
const dayTH = () => new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);

export function loadLikedToday(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(LIKED_KEY) ?? "{}") as { day?: string; ids?: string[] };
    return v.day === dayTH() && Array.isArray(v.ids) ? v.ids : [];
  } catch {
    return [];
  }
}

export function saveLikedToday(ids: string[]) {
  localStorage.setItem(LIKED_KEY, JSON.stringify({ day: dayTH(), ids }));
}

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public data: Record<string, unknown>,
  ) {
    super(message);
  }
}

export async function api<T>(path: string, init?: RequestInit & { json?: unknown }): Promise<T> {
  // โหมดตัวอย่าง: ไม่เรียกเซิร์ฟเวอร์ ใช้ข้อมูลจำลองในเบราว์เซอร์แทน
  if (isDemo()) return demoApi<T>(path, init, (m, st, d) => new ApiError(m, st, d));
  const { json, ...rest } = init ?? {};
  const res = await fetch(path, {
    ...rest,
    headers: json !== undefined ? { "Content-Type": "application/json", ...rest.headers } : rest.headers,
    body: json !== undefined ? JSON.stringify(json) : rest.body,
    cache: "no-store",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError((data as { error?: string }).error ?? `HTTP ${res.status}`, res.status, data);
  return data as T;
}
