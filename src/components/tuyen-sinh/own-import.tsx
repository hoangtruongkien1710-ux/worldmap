"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { AlertTriangle, CheckCircle2, FileSpreadsheet, Lightbulb, RefreshCw, Trash2, Upload, Wand2, XCircle } from "lucide-react";
import { ModalButton, useCloseModal } from "@/components/ui/modal";
import { checkOwnRows, importOwnRows, previewOwnImport } from "@/lib/actions/lead-import-own";
import type { CheckedRow, WaitRow } from "@/lib/leads/wait-import";

type Course = { code: string; name: string };

/** Nút + popup nhập Excel học viên chờ lớp (sale nhập cho chính mình, admin chọn sale). */
export function OwnImportButton({ sales }: { sales?: { id: string; name: string }[] }) {
  return (
    <ModalButton label="Nhập Excel học viên chờ lớp" icon={<Upload size={16} />} title="Nhập Excel học viên chờ lớp" subtitle="Xem trước, sửa lỗi ngay trong bảng rồi mới nhập" size="xl">
      <OwnImportForm sales={sales} />
    </ModalButton>
  );
}

const FIELDS: { k: keyof WaitRow; label: string; w: string; ph?: string }[] = [
  { k: "studentName", label: "Họ tên học sinh", w: "min-w-[150px]" }, { k: "birthDate", label: "Ngày sinh", w: "w-[100px]", ph: "dd/mm/yyyy" },
  { k: "studentPhone", label: "SĐT học sinh", w: "w-[110px]" }, { k: "parentName", label: "Phụ huynh", w: "min-w-[130px]" },
  { k: "parentPhone", label: "SĐT phụ huynh", w: "w-[110px]" },
];

function OwnImportForm({ sales }: { sales?: { id: string; name: string }[] }) {
  const close = useCloseModal();
  const router = useRouter();
  const fileInput = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState("");
  const [saleId, setSaleId] = useState("");
  const [rows, setRows] = useState<CheckedRow[] | null>(null);
  const [courses, setCourses] = useState<Course[]>([]);
  const [err, setErr] = useState("");
  const [dirty, setDirty] = useState(false);
  const [busy, start] = useTransition();

  const preview = () => start(async () => {
    setErr(""); setRows(null);
    const file = fileInput.current?.files?.[0];
    if (!file) { setErr("Chọn file Excel (.xlsx) trước."); return; }
    const fd = new FormData(); fd.set("file", file);
    const r = await previewOwnImport(fd);
    if (r.ok) { setRows(r.rows); setCourses(r.courses); setFileName(r.fileName); setDirty(false); } else setErr(r.error);
  });
  const recheck = (list: CheckedRow[] = rows ?? []) => start(async () => {
    const r = await checkOwnRows(JSON.stringify(list.map((c) => c.row)));
    if (r.ok) { setRows(r.rows); setDirty(false); } else setErr(r.error);
  });
  const edit = (i: number, k: keyof WaitRow, v: string | boolean) => { setRows((l) => l && l.map((c, j) => (j === i ? { ...c, row: { ...c.row, [k]: v } } : c))); setDirty(true); };
  const remove = (i: number) => { const next = (rows ?? []).filter((_, j) => j !== i); setRows(next); if (next.length) recheck(next); };
  const confirm = () => start(async () => {
    if (!rows) return;
    const fd = new FormData();
    fd.set("rows", JSON.stringify(rows.map((c) => c.row))); fd.set("fileName", fileName); if (sales) fd.set("saleId", saleId);
    const r = await importOwnRows({ ok: false }, fd);
    if (r.ok) { router.refresh(); close(); } else setErr(r.error ?? "Không nhập được.");
  });

  const nErr = rows?.filter((c) => c.errors.length).length ?? 0;
  const nWarn = rows?.filter((c) => !c.errors.length && c.warnings.length).length ?? 0;
  const nOk = (rows?.length ?? 0) - nErr - nWarn;
  const blocked = !rows || rows.length === 0 || nErr > 0 || dirty || (!!sales && !saleId);

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
        <label className="block"><span className="mb-1.5 block text-sm font-semibold text-slate-700">File Excel (.xlsx)</span>
          <input ref={fileInput} type="file" accept=".xlsx" className="input" onChange={() => { setRows(null); setErr(""); }} /></label>
        <div className="flex items-end"><button type="button" className="btn btn-primary" disabled={busy} onClick={preview}><Upload size={15} />{busy && !rows ? "Đang đọc…" : "Xem trước"}</button></div>
      </div>
      {sales && (
        <label className="block max-w-xs"><span className="mb-1.5 block text-sm font-semibold text-slate-700">Sale chăm sóc các học viên này</span>
          <select className="input" value={saleId} onChange={(e) => setSaleId(e.target.value)}><option value="">— chọn sale —</option>{sales.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
      )}
      <div className="flex items-start gap-2 rounded-xl bg-sky-50 px-3.5 py-3 text-sm leading-relaxed text-sky-900">
        <Lightbulb size={16} className="mt-0.5 shrink-0" />
        <span>Học viên nhập xong sẽ vào danh sách <b>chờ đóng tiền</b>, sale chăm sóc mặc định là <b>người nhập</b>. Chưa có file? <a className="font-semibold underline" href="/tuyen-sinh/mau-cho-lop">Tải file mẫu</a>.</span>
      </div>
      {err && <div className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">{err}</div>}

      {rows && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <FileSpreadsheet size={16} className="text-slate-400" /><b>{fileName}</b><span className="text-slate-500">· {rows.length} dòng</span>
            <span className="badge bg-emerald-50 text-emerald-700"><CheckCircle2 size={13} className="mr-1" />{nOk} hợp lệ</span>
            {nWarn > 0 && <span className="badge bg-amber-50 text-amber-700"><AlertTriangle size={13} className="mr-1" />{nWarn} có cảnh báo</span>}
            {nErr > 0 && <span className="badge bg-rose-50 text-rose-700"><XCircle size={13} className="mr-1" />{nErr} cần sửa</span>}
            <button type="button" className="btn ml-auto !px-3 !py-1.5 text-xs" disabled={busy} onClick={() => recheck()}><RefreshCw size={14} className={busy ? "animate-spin" : ""} />Kiểm tra lại</button>
          </div>
          {nErr > 0 && <p className="text-xs text-slate-500">Sửa trực tiếp trong ô, rời khỏi ô là hệ thống tự kiểm tra và chuẩn hóa lại. Dòng đỏ phải sửa hoặc xóa mới nhập được; dòng vàng chỉ là nhắc.</p>}
          <div className="max-h-[48vh] overflow-auto rounded-xl border border-slate-300">
            <table className="xl min-w-[1100px]">
              <thead><tr>
                <th className="w-9 text-center">#</th>
                {FIELDS.map((f) => <th key={f.k}>{f.label}</th>)}
                <th className="min-w-[160px]">Khóa học</th><th className="w-[110px] text-right">Học phí chốt</th><th>Giờ học mong muốn</th><th className="w-9" />
              </tr></thead>
              <tbody>
                {rows.flatMap((c, i) => {
                  const bad = (k: string) => c.errors.some((e) => e.field === k), warn = (k: string) => c.warnings.some((e) => e.field === k);
                  const cell = (k: keyof WaitRow, w?: string, ph?: string) => (
                    <input value={String(c.row[k])} placeholder={ph} onChange={(e) => edit(i, k, e.target.value)} onBlur={() => dirty && recheck()}
                      onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); (e.target as HTMLInputElement).blur(); } }}
                      className={clsx("w-full rounded-md border px-2 py-1 text-[13px] outline-none focus:ring-2 focus:ring-brand-200", w, bad(k) ? "border-rose-400 bg-rose-50" : warn(k) ? "border-amber-300 bg-amber-50" : "border-transparent bg-transparent hover:border-slate-200")} />
                  );
                  const msgs = [...c.errors.map((x) => ({ ...x, t: "e" as const })), ...c.warnings.map((x) => ({ ...x, t: "w" as const }))];
                  const out = [
                    <tr key={c.row.id} className={clsx(c.errors.length && "!bg-rose-50/40")}>
                      <td className="text-center text-slate-400">{i + 1}</td>
                      {FIELDS.map((f) => <td key={f.k} className="!p-0.5">{cell(f.k, f.w, f.ph)}</td>)}
                      <td className="!p-0.5">
                        <select value={c.row.course} onChange={(e) => { edit(i, "course", e.target.value); recheckWith(i, e.target.value); }} className={clsx("w-full rounded-md border px-1.5 py-1 text-[13px]", bad("course") ? "border-rose-400 bg-rose-50" : "border-transparent bg-transparent hover:border-slate-200")}>
                          <option value="">— chọn khóa —</option>
                          {!courses.some((k) => k.code === c.row.course) && c.row.course && <option value={c.row.course}>Không khớp: {c.row.course}</option>}
                          {courses.map((k) => <option key={k.code} value={k.code}>{k.name}</option>)}
                        </select>
                      </td>
                      <td className="!p-0.5 text-right">{cell("fee", "text-right")}</td>
                      <td className="!p-0.5">{cell("preferredTime")}</td>
                      <td className="text-center"><button type="button" aria-label="Xóa dòng" title="Xóa dòng này" onClick={() => remove(i)} className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"><Trash2 size={14} /></button></td>
                    </tr>,
                  ];
                  if (msgs.length || c.changes.length) out.push(
                    <tr key={`${c.row.id}m`}><td /><td colSpan={9} className="!py-1.5 text-xs leading-relaxed">
                      {msgs.map((m, j) => (
                        <div key={j} className={clsx("flex gap-1.5", m.t === "e" ? "text-rose-700" : "text-amber-700")}>
                          {m.t === "e" ? <XCircle size={13} className="mt-0.5 shrink-0" /> : <AlertTriangle size={13} className="mt-0.5 shrink-0" />}
                          <span><b>{m.msg}</b> <span className="font-normal text-slate-600">Cách sửa: {m.hint}</span></span>
                        </div>
                      ))}
                      {c.errors.concat(c.warnings).some((m) => m.field === "row") && (
                        <label className="mt-1 flex items-center gap-1.5 text-slate-600"><input type="checkbox" checked={c.row.force} onChange={(e) => { edit(i, "force", e.target.checked); recheckWith(i, undefined, e.target.checked); }} /> Vẫn thêm dòng này (không phải trùng)</label>
                      )}
                      {c.changes.length > 0 && <div className="flex gap-1.5 text-sky-700"><Wand2 size={13} className="mt-0.5 shrink-0" /><span>Đã chuẩn hóa: {c.changes.join(" · ")}</span></div>}
                    </td></tr>,
                  );
                  return out;
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="-mx-6 -mb-6 flex justify-end gap-3 border-t border-slate-100 bg-slate-50/80 px-6 py-4">
        <button type="button" className="btn px-5" onClick={close}>Hủy</button>
        <button type="button" className="btn btn-primary px-5" disabled={busy || blocked} onClick={confirm}>{busy && rows ? "Đang xử lý…" : `Nhập ${rows?.length ?? 0} học viên`}</button>
      </div>
    </div>
  );

  // Đổi khóa học hoặc tick “Vẫn thêm”: kiểm tra lại ngay (không chờ rời ô).
  function recheckWith(i: number, course?: string, force?: boolean) {
    const next = (rows ?? []).map((c, j) => (j === i ? { ...c, row: { ...c.row, ...(course !== undefined ? { course } : {}), ...(force !== undefined ? { force } : {}) } } : c));
    recheck(next);
  }
}
