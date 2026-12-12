"use client";

import { useState } from "react";

const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, "0"));
const MINUTES = Array.from({ length: 12 }, (_, i) => String(i * 5).padStart(2, "0"));

/** Chọn giờ kiểu 24 giờ (00–23 : phút cách 5), không phụ thuộc AM/PM của trình duyệt. Gửi lên dạng "HH:mm" qua ô ẩn `name`. */
export function Time24({ name, defaultValue = "18:00", label }: { name: string; defaultValue?: string; label?: string }) {
  const [h0, m0] = /^\d{2}:\d{2}$/.test(defaultValue) ? defaultValue.split(":") : ["18", "00"];
  const [h, setH] = useState(h0);
  const [m, setM] = useState(m0); // phút lẻ của dữ liệu cũ vẫn giữ được
  const mins = MINUTES.includes(m) ? MINUTES : [...MINUTES, m].sort();
  return (
    <span className="inline-flex items-center gap-1">
      <input type="hidden" name={name} value={`${h}:${m}`} />
      <select aria-label={`${label ?? "Giờ"} (giờ)`} value={h} onChange={(e) => setH(e.target.value)} className="input w-[68px] px-2 py-1.5">
        {HOURS.map((x) => <option key={x} value={x}>{x}</option>)}
      </select>
      <span className="font-semibold text-slate-500">:</span>
      <select aria-label={`${label ?? "Giờ"} (phút)`} value={m} onChange={(e) => setM(e.target.value)} className="input w-[68px] px-2 py-1.5">
        {mins.map((x) => <option key={x} value={x}>{x}</option>)}
      </select>
    </span>
  );
}
