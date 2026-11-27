import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans_Thai, Mitr } from "next/font/google";
import "./globals.css";

const display = Mitr({
  subsets: ["thai", "latin"],
  weight: ["500", "600"],
  variable: "--font-mitr",
});
const body = IBM_Plex_Sans_Thai({
  subsets: ["thai", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-plex",
});

export const metadata: Metadata = {
  title: "หมู่บ้านตุ๊กตาหิมะหน้าบริษัท ☃️",
  description: "ปั้นตุ๊กตาหิมะ ส่งคำอธิษฐาน และทำสงครามปาหิมะกับเพื่อนร่วมงาน",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0b1430",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="th" className={`${display.variable} ${body.variable}`}>
      <body>{children}</body>
    </html>
  );
}
