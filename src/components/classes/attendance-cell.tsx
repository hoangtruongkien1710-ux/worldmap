"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { setAttendanceOne } from "@/lib/actions/sessions";

const OPTS = [
  { k: "PRESENT", t: "C", label: "Có mặt", cls: "bg-emerald-50 text-emerald-700", on: "bg-emerald-500 text-white ring-emerald-500" },
  { k: "EXCUSED", t: "P", label: "Vắng phép", cls: "bg-amber-50 text-amber-700", on: "bg-amber-500 text-white ring-amber-500" },
  { k: "ABSENT", t: "V", label: "Vắng", cls: "bg-rose-50 text-rose-700", on: "bg-rose-500 text-white ring-rose-500" },
] as const;

/** Ô điểm danh trong bảng: bấm để sửa trạng thái + ghi chú của một học viên ở một buổi (kể cả buổi đã lưu). */
export function AttendanceCell({ sessionId, studentId, studentName, dateLabel, value, note }: {
  sessionId: string; studentId: string; studentName: string; dateLabel: string; value: string | null; note?: string | null;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pick, setPick] = useState<string>(value ?? "PRESENT");
  const [text, setText] = useState(note ?? "");
  const [err, setErr] = useState("");
  const [busy, start] = useTransition();
  const box = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);
  const cur = OPTS.find((o) => o.k === value);
  const show = () => { setPick(value ?? "PRESENT"); setText(note ?? ""); setErr(""); setOpen((x) => !x); };
  const save = () => {
    if (/ {2,}/.test(text)) { setErr("Ghi chú không được có 2 dấu cách liền nhau."); return; }
    start(async () => {
      const r = await setAttendanceOne(sessionId, studentId, pick, text.trim());
      if (r.ok) { setOpen(false); router.refresh(); } else setErr(r.error ?? "Không lưu được");
    });
  };
  return (
    <span ref={box} className="relative inline-block">
      <button type="button" disabled={busy} onClick={show} title={cur ? `${cur.label}${note ? ` · ${note}` : ""} – bấm để sửa` : "Chưa điểm danh – bấm để điểm danh"}
        className={clsx("inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-xs font-bold transition hover:ring-2 hover:ring-brand-300", cur ? cur.cls : "bg-slate-100 text-slate-400", note && "ring-1 ring-current", busy && "opacity-50")}>
        {cur ? cur.t : "?"}
      </button>
      {open && (
        <span className="absolute left-1/2 top-full z-30 mt-1 block w-60 -translate-x-1/2 rounded-xl bg-white p-3 text-left shadow-lg ring-1 ring-slate-200" role="dialog" aria-label={`Điểm danh ${studentName}`}>
          <span className="block text-xs font-semibold text-slate-700">{studentName}</span>
          <span className="mb-2 block text-[11px] text-slate-500">{dateLabel}</span>
          <span className="flex gap-1">
            {OPTS.map((o) => (
              <button key={o.k} type="button" onClick={() => setPick(o.k)} title={o.label}
                className={clsx("h-8 flex-1 rounded-lg text-xs font-bold ring-1", pick === o.k ? o.on : "bg-white text-slate-500 ring-slate-200 hover:bg-slate-50")}>
                {o.label}
              </button>
            ))}
          </span>
          <input value={text} onChange={(e) => setText(e.target.value)} maxLength={200} placeholder="Ghi chú (không bắt buộc)" className="input mt-2 w-full py-1.5 text-xs" />
          {err && <span className="mt-1 block text-[11px] font-semibold text-rose-600">{err}</span>}
          <span className="mt-2 flex justify-end gap-2">
            <button type="button" onClick={() => setOpen(false)} className="btn !px-2.5 !py-1 text-xs">Hủy</button>
            <button type="button" onClick={save} disabled={busy} className="btn btn-primary !px-2.5 !py-1 text-xs">{busy ? "Đang lưu…" : "Lưu"}</button>
          </span>
        </span>
      )}
    </span>
  );
}
