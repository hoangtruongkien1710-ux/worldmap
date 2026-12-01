"use client";

import { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronDown, RotateCcw, SlidersHorizontal } from "lucide-react";

/** Form lọc dạng GET: đổi dropdown/ngày là lọc ngay; ô chữ thì gõ xong bấm Enter. Không có nút Lọc, chỉ có nút Bỏ lọc nhỏ. */
export function FilterForm({ action, children, resetHref, active, className, remember }: { action: string; children: React.ReactNode; resetHref: string; active: boolean; className?: string; remember?: boolean }) {
  const ref = useRef<HTMLFormElement>(null);
  const router = useRouter();
  const key = `loc:${action}`;
  // remember: nhớ bộ lọc lần trước (trên máy này). Vào lại trang không có điều kiện lọc thì tự áp lại; bấm Bỏ lọc thì quên.
  useEffect(() => {
    if (!remember) return;
    const cur = window.location.search;
    if (cur) localStorage.setItem(key, cur);
    else { const saved = localStorage.getItem(key); if (saved) router.replace(action + saved); }
  });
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
      onChange={(e) => { const el = e.target as unknown as HTMLInputElement; if (el.tagName === "SELECT" || el.type === "date" || el.type === "month" || el.type === "checkbox") ref.current?.requestSubmit(); }}
      // Bỏ các ô trống để đường dẫn gọn (VD: /lop-hoc?tt=tat-ca)
      onSubmit={() => { ref.current?.querySelectorAll<HTMLInputElement | HTMLSelectElement>("input[name], select[name]").forEach((el) => { if (!el.value) el.disabled = true; }); }}
      className={clsx(!open && "hidden", className ?? "card mb-5 grid grid-cols-2 gap-3 p-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-8")}>
      {children}
      {/* Nút ẩn để bấm Enter trong ô chữ vẫn lọc được */}
      <button type="submit" hidden aria-hidden tabIndex={-1} />
      <div className="flex items-end">
        <Link href={resetHref} onClick={() => remember && localStorage.removeItem(key)} className={clsx("btn !px-2.5 !py-1.5 text-xs", !active && "pointer-events-none opacity-40")} aria-disabled={!active} title="Bỏ lọc"><RotateCcw size={13} /> Bỏ lọc</Link>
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
