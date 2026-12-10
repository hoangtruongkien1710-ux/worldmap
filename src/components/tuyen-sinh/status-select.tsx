"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { setLeadStatus } from "@/lib/actions/leads";
import { LEAD_STATUS, STATUS_CLS, STATUS_LABEL, type LeadStatusKey } from "@/lib/leads/constants";

/** Ô trạng thái dạng dropdown ngay trên bảng (giống ô có danh sách trong Excel). */
export function StatusSelect({ leadId, value, disabled }: { leadId: string; value: LeadStatusKey; disabled?: boolean }) {
  const router = useRouter();
  const [v, setV] = useState(value);
  const [err, setErr] = useState("");
  const [busy, start] = useTransition();
  if (disabled) return <span className={clsx("badge whitespace-nowrap", STATUS_CLS[value])}>{STATUS_LABEL[value]}</span>;
  return (
    <span className="block">
      <select value={v} disabled={busy} title={err || undefined}
        onChange={(e) => {
          const next = e.target.value as LeadStatusKey; const old = v;
          if (old === "REGISTERED" && !confirm("Đổi hồ sơ đã đăng ký sang trạng thái khác? Các khóa đang chờ lớp (nếu có) sẽ bị hủy chờ.")) return;
          setV(next); setErr("");
          start(async () => { const r = await setLeadStatus(leadId, next); if (r.ok) router.refresh(); else { setV(old); setErr(r.error ?? "Không đổi được"); } });
        }}
        className={clsx("w-full cursor-pointer rounded-md border-0 px-1.5 py-1 text-xs font-semibold outline-none ring-1 ring-slate-200", STATUS_CLS[v])}>
        {LEAD_STATUS.filter((s) => s !== "REGISTERED" || value === "REGISTERED").map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
      </select>
      {err && <span className="mt-0.5 block text-[11px] font-semibold text-rose-600">{err}</span>}
    </span>
  );
}
