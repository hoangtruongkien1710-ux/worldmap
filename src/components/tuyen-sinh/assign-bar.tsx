"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { assignLeads } from "@/lib/actions/leads";

/** Giao các hồ sơ đã tick (checkbox có form="assign-form") cho một sale. */
export function AssignBar({ sales }: { sales: { id: string; name: string }[] }) {
  const router = useRouter();
  const [st, run, pending] = useActionState(assignLeads, { ok: false });
  useEffect(() => { if (st.ok) router.refresh(); }, [st, router]);
  return (
    <form id="assign-form" action={run} className="flex flex-wrap items-center gap-2 text-sm">
      <span className="font-semibold text-slate-600">Giao các dòng đã tick cho</span>
      <select name="saleId" className="input !w-auto !py-1.5" required defaultValue="">
        <option value="" disabled>— chọn sale —</option>
        {sales.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
      </select>
      <button className="btn btn-primary !py-1.5" disabled={pending}>{pending ? "Đang giao…" : "Giao"}</button>
      {st.ok && st.message && <span className="font-semibold text-emerald-700">{st.message}</span>}
      {!st.ok && st.error && <span className="font-semibold text-rose-600">{st.error}</span>}
    </form>
  );
}
