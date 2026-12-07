"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import type { Identity } from "@/lib/types";

export default function IdentityModal({
  initial,
  onSave,
  onCancel,
}: {
  initial: Partial<Identity> & { uuid: string };
  onSave: (i: Identity) => void;
  onCancel?: () => void;
}) {
  const [name, setName] = useState(initial.name ?? "");
  const [dept, setDept] = useState(initial.dept ?? "");
  const ok = name.trim() && dept.trim();

  return (
    <motion.div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-[#0b1430]/70 p-4 backdrop-blur-sm"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      <motion.form
        initial={{ scale: 0.95, y: 20 }}
        animate={{ scale: 1, y: 0 }}
        className="frost w-full max-w-sm rounded-3xl p-6 text-center"
        onSubmit={(e) => {
          e.preventDefault();
          if (ok) onSave({ uuid: initial.uuid, name: name.trim(), dept: dept.trim() });
        }}
      >
        <div className="text-5xl">☃️</div>
        <h2 className="mt-2 font-display text-2xl text-[var(--ink)]">ยินดีต้อนรับสู่ SEMed Snow Fest!</h2>
        <p className="mt-1 text-sm text-slate-600">บอกชื่อเล่นกับแผนกหน่อย จะได้รู้ว่าใครปาหิมะใส่ใคร 😈</p>
        <div className="mt-5 space-y-2 text-left">
          <input className="field" placeholder="ชื่อเล่น" value={name} maxLength={40} autoFocus onChange={(e) => setName(e.target.value)} />
          <input className="field" placeholder="แผนก เช่น IT, บัญชี, HR" value={dept} maxLength={40} onChange={(e) => setDept(e.target.value)} />
        </div>
        <button
          disabled={!ok}
          className="mt-5 w-full rounded-2xl bg-[var(--berry)] py-3 font-display text-white shadow-lg transition hover:brightness-110 disabled:opacity-50"
        >
          เข้าร่วมงาน 🎄
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} className="mt-2 text-sm text-slate-500 hover:underline">
            ยกเลิก
          </button>
        )}
        <p className="mt-4 text-xs text-slate-500">มีตุ๊กตาอยู่แล้วจากเครื่องอื่น? เข้ามาแล้วคลิกตุ๊กตาตัวเอง ใส่ PIN เพื่อกู้คืนได้</p>
      </motion.form>
    </motion.div>
  );
}
