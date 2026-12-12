"use client";

import { useRef, useState } from "react";
import clsx from "clsx";

export const REASON_MAX = 200;

/** Ô lý do nhiều dòng + các nút gợi ý: bấm nút là điền sẵn (bấm nút khác để đổi), vẫn gõ sửa được. Tối đa 200 ký tự. */
export function ReasonInput({ name, options, defaultValue = "", placeholder }: { name: string; options: string[]; defaultValue?: string; placeholder?: string }) {
  const [v, setV] = useState(defaultValue);
  const ref = useRef<HTMLTextAreaElement>(null);
  const pick = (o: string) => {
    setV(o);
    const el = ref.current;
    if (el) { el.setCustomValidity(""); el.focus(); }
  };
  return (
    <div>
      <div className="mb-2 flex flex-wrap gap-1.5">
        {options.map((o) => (
          <button key={o} type="button" onClick={() => pick(o)}
            className={clsx("rounded-full px-2.5 py-1 text-xs font-medium ring-1 transition", v === o ? "bg-brand-500 text-white ring-brand-500" : "bg-white text-slate-600 ring-slate-200 hover:bg-slate-50")}>
            {o}
          </button>
        ))}
      </div>
      <textarea ref={ref} name={name} value={v} onChange={(e) => setV(e.target.value)} required maxLength={REASON_MAX} rows={3}
        placeholder={placeholder} className="input resize-y" />
      <div className="mt-1 text-right text-[11px] text-slate-400">{v.length}/{REASON_MAX}</div>
    </div>
  );
}
