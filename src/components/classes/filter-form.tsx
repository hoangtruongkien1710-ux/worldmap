"use client";

import { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import Link from "next/link";
import { ChevronDown, RotateCcw, SlidersHorizontal } from "lucide-react";

/** Form lọc dạng GET: đổi dropdown là lọc ngay, không cần bấm nút. */
export function FilterForm({ action, children, resetHref, active, className }: { action: string; children: React.ReactNode; resetHref: string; active: boolean; className?: string }) {
  const ref = useRef<HTMLFormElement>(null);
  const [open, setOpen] = useState(true);
  // Màn hình nhỏ (điện thoại, laptop bé): mặc định thu nhỏ để danh sách không bị che.
  useEffect(() => { if (window.matchMedia("(max-width: 1023px), (max-height: 760px)").matches) setOpen(false); }, []);
  return (
    <div className="print:hidden">
    <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className={clsx("btn !py-1.5", open ? "mb-2" : "mb-4")}>
      <SlidersHorizontal size={15} /> Bộ lọc{active && <span className="h-2 w-2 rounded-full bg-brand-500" title="Đang lọc" />}
      <ChevronDown size={15} className={clsx("transition", open && "rotate-180")} />
    </button>
    <form ref={ref} action={action}
      onChange={(e) => { if ((e.target as HTMLElement).tagName === "SELECT") ref.current?.requestSubmit(); }}
      // Bỏ các ô trống để đường dẫn gọn (VD: /lop-hoc?tt=tat-ca)
      onSubmit={() => { ref.current?.querySelectorAll<HTMLInputElement | HTMLSelectElement>("input[name], select[name]").forEach((el) => { if (!el.value) el.disabled = true; }); }}
      className={clsx(!open && "hidden", className ?? "card mb-5 grid grid-cols-2 gap-3 p-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-8")}>
      {children}
      <div className="col-span-2 flex items-end gap-2 sm:col-span-1">
        <button className="btn btn-primary flex-1">Lọc</button>
        {active && <Link href={resetHref} className="btn" aria-label="Bỏ lọc" title="Bỏ lọc"><RotateCcw size={16} /></Link>}
      </div>
    </form>
    </div>
  );
}

export function FilterSelect({ label, name, value, children }: { label: string; name: string; value?: string; children: React.ReactNode }) {
  return (
    <label className="block min-w-0">
      <span className="mb-1 block text-xs font-semibold text-slate-500">{label}</span>
      <select name={name} defaultValue={value ?? ""} className="input w-full">{children}</select>
    </label>
  );
}
