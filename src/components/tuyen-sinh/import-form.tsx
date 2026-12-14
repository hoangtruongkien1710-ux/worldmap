"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, CheckCircle2, FileSpreadsheet, Upload } from "lucide-react";
import clsx from "clsx";
import { useCloseModal } from "@/components/ui/modal";
import { importLeads, previewLeadImport, type LeadPreview } from "@/lib/actions/leads";

/** Nhập data đăng ký từ Excel: chọn file + ghi nguồn → xem trước (chưa ghi gì) → xác nhận. */
export function LeadImportForm() {
  const close = useCloseModal();
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [source, setSource] = useState("");
  const [note, setNote] = useState("");
  const [dup, setDup] = useState(false);
  const [skipBad, setSkipBad] = useState(false);
  const [prev, setPrev] = useState<LeadPreview | null>(null);
  const [err, setErr] = useState("");
  const [busy, start] = useTransition();

  const fd = () => { const f = new FormData(); if (file) f.set("file", file); f.set("source", source.trim()); f.set("note", note); if (dup) f.set("includeDup", "1"); if (skipBad) f.set("skipBad", "1"); return f; };
  const preview = () => start(async () => {
    setErr(""); setPrev(null);
    if (!file) { setErr("Chọn file Excel (.xlsx) data đăng ký."); return; }
    const r = await previewLeadImport(fd());
    if (r.ok) setPrev(r); else setErr(r.error);
  });
  const confirm = () => start(async () => {
    if (!source.trim()) { setErr("Ghi nguồn data của đợt này (VD: Form Facebook tháng 12)."); return; }
    const r = await importLeads({ ok: false }, fd());
    if (r.ok) { router.refresh(); close(); } else setErr(r.error ?? "Không nhập được.");
  });
  const badRows = prev?.ok ? prev.rows.filter((r) => r.errors.length).length : 0;
  const blocked = !prev || !prev.ok || prev.rows.length === 0 || (badRows > 0 && !skipBad) || badRows === prev.rows.length || (!dup && prev.dupCount === prev.rows.length);
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block"><span className="mb-1 block text-sm font-medium text-slate-700">File data (.xlsx)</span>
          <input type="file" accept=".xlsx" className="input" onChange={(e) => { setFile(e.target.files?.[0] ?? null); setPrev(null); setErr(""); }} /></label>
        <label className="block"><span className="mb-1 block text-sm font-medium text-slate-700">Nguồn data của đợt này <span className="text-rose-600">*</span></span>
          <input className="input" value={source} maxLength={80} placeholder="VD: Form Facebook – chiến dịch tháng 12" onChange={(e) => setSource(e.target.value)} /></label>
      </div>
      <label className="block"><span className="mb-1 block text-sm font-medium text-slate-700">Ghi chú đợt nhập</span>
        <input className="input" value={note} onChange={(e) => setNote(e.target.value)} /></label>
      <p className="text-xs text-slate-500">Hệ thống tự ghi thời gian nhập và tài khoản nhập. Cột STT trong file dùng để chia data theo dải số (nếu thiếu, tự đánh số). <a className="font-semibold text-brand-600 hover:underline" href="/tuyen-sinh/mau">Tải file mẫu</a></p>
      {err && <div className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{err}</div>}
      {prev?.ok && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2 text-sm"><FileSpreadsheet size={16} className="text-slate-400" /><b>{prev.fileName}</b> · {prev.rows.length} dòng
            {prev.dupCount > 0 && <span className="badge bg-amber-50 text-amber-700">{prev.dupCount} dòng trùng SĐT</span>}</div>
          {prev.dupCount > 0 && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={dup} onChange={(e) => setDup(e.target.checked)} /> Vẫn nhập các dòng trùng (mặc định bỏ qua)</label>}
          {prev.warnings.map((w, i) => <div key={i} className="flex gap-2 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800"><AlertTriangle size={16} className="mt-0.5 shrink-0" />{w}</div>)}
          <div className="max-h-[40vh] overflow-auto rounded-xl border border-slate-200">
            <table className="xl min-w-[640px]">
              <thead><tr><th>Dòng</th><th>STT</th><th>Học sinh</th><th>SĐT</th><th>Khóa quan tâm</th><th>Sale</th><th>Kiểm tra</th></tr></thead>
              <tbody>
                {prev.rows.map((r) => (
                  <tr key={r.line} className={clsx(r.errors.length && "bg-rose-50/60")}>
                    <td className="text-slate-400">{r.line}</td><td>{r.seq}</td>
                    <td className="font-medium">{r.studentName || "—"}<div className="text-[11px] font-normal text-slate-500">{r.parentName}</div></td>
                    <td>{r.studentPhone ?? r.parentPhone ?? "—"}</td><td>{r.interest ?? "—"}</td><td>{r.saleMatched ?? r.saleName ?? "—"}</td>
                    <td>
                      {r.errors.map((e, i) => <div key={i} className="font-semibold text-rose-600">{e}</div>)}
                      {r.warnings.map((e, i) => <div key={i} className="text-amber-700">{e}</div>)}
                      {r.dup && <div className="text-amber-700">Trùng {"code" in r.dup ? `hồ sơ ${r.dup.code}${r.dup.sale ? ` (sale ${r.dup.sale})` : ""}` : `dòng ${r.dup.fileLine} trong file`}</div>}
                      {r.oldStudent && <div className="text-sky-700">Đã là học viên {r.oldStudent.code}</div>}
                      {!r.errors.length && !r.warnings.length && !r.dup && <CheckCircle2 size={14} className="text-emerald-600" />}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {badRows > 0 && (
            <div className="space-y-2 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">
              <div>Có {badRows} dòng lỗi (tô đỏ). Sửa file rồi chọn lại, hoặc bỏ qua các dòng này và nhập phần còn lại.</div>
              {badRows < prev.rows.length && <label className="flex items-center gap-2 font-semibold"><input type="checkbox" checked={skipBad} onChange={(e) => setSkipBad(e.target.checked)} /> Bỏ qua {badRows} dòng lỗi, nhập các dòng hợp lệ</label>}
            </div>
          )}
        </div>
      )}
      <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
        <button type="button" className="btn" onClick={close}>Hủy</button>
        <button type="button" className="btn" disabled={busy || !file} onClick={preview}><Upload size={15} />{busy && !prev ? "Đang đọc…" : "Xem trước"}</button>
        <button type="button" className="btn btn-primary" disabled={busy || blocked} onClick={confirm}>{busy && prev ? "Đang nhập…" : "Nhập data"}</button>
      </div>
    </div>
  );
}
