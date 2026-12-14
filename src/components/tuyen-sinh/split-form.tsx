"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import { assignRanges } from "@/lib/actions/leads";
import { checkRanges } from "@/lib/leads/parse";

type Row = { from: string; to: string; saleId: string };

/** Chia data theo dải số thứ tự: “Từ STT – Đến STT – Sale”, kiểm tra trùng/lệch ngay khi gõ. */
export function SplitForm({ batchId, maxSeq, seqs, sales }: { batchId: string; maxSeq: number; seqs: number[]; sales: { id: string; name: string }[] }) {
  const router = useRouter();
  const [rows, setRows] = useState<Row[]>([{ from: "1", to: "", saleId: "" }]);
  const [overwrite, setOverwrite] = useState(false);
  const [st, run, pending] = useActionState(assignRanges.bind(null, batchId), { ok: false });
  useEffect(() => { if (st.ok) router.refresh(); }, [st, router]);
  const set = (i: number, k: keyof Row, v: string) => setRows((r) => r.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  const filled = rows.filter((r) => r.from || r.to || r.saleId);
  const errs = filled.length ? checkRanges(filled.map((r) => ({ from: Number(r.from), to: Number(r.to), saleId: r.saleId })), maxSeq) : [];
  // Đếm theo hồ sơ thật trong đợt (STT có thể bị nhảy số), không theo độ dài dải.
  const inRange = (r: Row) => (r.from && r.to ? seqs.filter((q) => q >= Number(r.from) && q <= Number(r.to)).length : 0);
  const total = filled.reduce((s, r) => s + inRange(r), 0);
  return (
    <form action={run} className="space-y-3">
      <table className="xl max-w-xl">
        <thead><tr><th className="w-24">Từ STT</th><th className="w-24">Đến STT</th><th>Sale</th><th className="w-20">Số hồ sơ</th><th className="w-10" /></tr></thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              <td><input name="from" type="number" min={1} max={maxSeq} value={r.from} onChange={(e) => set(i, "from", e.target.value)} className="input !py-1" /></td>
              <td><input name="to" type="number" min={1} max={maxSeq} value={r.to} onChange={(e) => set(i, "to", e.target.value)} className="input !py-1" /></td>
              <td><select name="sale" value={r.saleId} onChange={(e) => set(i, "saleId", e.target.value)} className="input !py-1"><option value="">— chọn sale —</option>{sales.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></td>
              <td className="text-center">{r.from && r.to ? inRange(r) : "—"}</td>
              <td className="text-center"><button type="button" aria-label="Xóa dải" className="text-slate-400 hover:text-rose-600" onClick={() => setRows((x) => (x.length > 1 ? x.filter((_, j) => j !== i) : x))}><Trash2 size={15} /></button></td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <button type="button" className="btn !py-1.5" onClick={() => setRows((r) => [...r, { from: String((Number(r[r.length - 1]?.to) || 0) + 1), to: "", saleId: "" }])}><Plus size={15} /> Thêm dải</button>
        <label className="flex items-center gap-2"><input type="checkbox" name="overwrite" value="1" checked={overwrite} onChange={(e) => setOverwrite(e.target.checked)} /> Ghi đè cả dòng đã giao</label>
        <span className="text-slate-500">Đã chọn {total}/{seqs.length} hồ sơ</span>
      </div>
      {errs.map((e, i) => <div key={i} className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{e}</div>)}
      {!st.ok && st.error && <div className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{st.error}</div>}
      {st.ok && st.message && <div className="rounded-xl bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-700">{st.message}</div>}
      <button className="btn btn-primary" disabled={pending || errs.length > 0 || filled.length === 0}>{pending ? "Đang chia…" : "Chia data"}</button>
    </form>
  );
}
