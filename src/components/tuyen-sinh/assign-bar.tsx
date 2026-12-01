"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { assignLeads } from "@/lib/actions/leads";

const boxes = () => Array.from(document.querySelectorAll<HTMLInputElement>("input[name=leadIds]"));

/** Giao các hồ sơ đã chọn (tick hoặc quét chuột ở cột STT) cho một sale. */
export function AssignBar({ sales }: { sales: { id: string; name: string }[] }) {
  const router = useRouter();
  const [st, run, pending] = useActionState(assignLeads, { ok: false });
  const [n, setN] = useState(0);
  useEffect(() => { if (st.ok) { router.refresh(); setN(0); } }, [st, router]);
  useEffect(() => {
    const h = () => setN(boxes().filter((b) => b.checked).length);
    document.addEventListener("change", h);
    return () => document.removeEventListener("change", h);
  }, []);
  const all = (v: boolean) => { boxes().forEach((b) => { b.checked = v; }); setN(v ? boxes().length : 0); };
  return (
    <form id="assign-form" action={run} className="flex flex-wrap items-center gap-2 text-sm">
      <span className="font-semibold text-slate-600">Đã chọn <b className="text-brand-700">{n}</b> hồ sơ</span>
      <button type="button" className="btn !px-2.5 !py-1 text-xs" onClick={() => all(true)}>Chọn cả trang</button>
      <button type="button" className="btn !px-2.5 !py-1 text-xs" onClick={() => all(false)}>Bỏ chọn</button>
      <span className="text-slate-400">→ giao cho</span>
      <select name="saleId" className="input !w-auto !py-1.5" required defaultValue="">
        <option value="" disabled>— chọn sale —</option>
        {sales.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
      </select>
      <button className="btn btn-primary !py-1.5" disabled={pending || n === 0}>{pending ? "Đang giao…" : "Giao"}</button>
      <span className="hidden text-xs text-slate-500 lg:inline">Mẹo: nhấn giữ chuột ở cột STT rồi quét xuống để chọn nhanh.</span>
      {st.ok && st.message && <span className="font-semibold text-emerald-700">{st.message}</span>}
      {!st.ok && st.error && <span className="font-semibold text-rose-600">{st.error}</span>}
    </form>
  );
}
