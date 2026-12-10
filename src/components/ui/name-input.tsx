"use client";

import { useState } from "react";
import clsx from "clsx";
import { nameError } from "@/lib/validate";

/** Ô nhập họ tên: báo lỗi ngay khi gõ quá 40 ký tự hoặc có 2 dấu cách liền nhau, và chặn lưu khi còn lỗi. */
export function NameInput({ label = "Họ tên", className, onChange, ...props }: Omit<React.InputHTMLAttributes<HTMLInputElement>, "type" | "maxLength"> & { label?: string }) {
  const [err, setErr] = useState<string | null>(null);
  return (
    <>
      <input {...props} type="text" aria-invalid={!!err} data-own-check=""
        className={clsx("input", err && "!border-rose-400 !ring-rose-100", className)}
        onChange={(e) => { const v = e.target.value; const m = / {2,}/.test(v) ? `${label} không được có 2 dấu cách liền nhau.` : nameError(v.trim(), label); setErr(m); e.target.setCustomValidity(m ?? ""); onChange?.(e); }} />
      {err && <span className="mt-1 block text-xs font-medium text-rose-600">{err}</span>}
    </>
  );
}
