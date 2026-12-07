import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: { unoptimized: true },
  // สคริปต์ปุ่มที่ฝังในเว็บอื่น (HIS): ต้องมี CORS เพราะแท็กฝังใช้ crossorigin + integrity
  headers() {
    return [
      {
        source: "/osv-button.js",
        headers: [
          { key: "Access-Control-Allow-Origin", value: "*" },
          { key: "Cache-Control", value: "public, max-age=300, must-revalidate" },
        ],
      },
    ];
  },
};

export default nextConfig;
