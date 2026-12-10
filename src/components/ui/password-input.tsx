"use client";

import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import clsx from "clsx";
import { passwordError } from "@/lib/validate";

/** Ô mật khẩu có nút con mắt để hiện / ẩn chữ đang nhập. `validate`: báo lỗi ngay khi gõ (có dấu cách, quá ngắn) và chặn lưu. */
export function PasswordInput({ className, validate, onChange, ...props }: Omit<React.InputHTMLAttributes<HTMLInputElement>, "type"> & { validate?: boolean }) {
  const [show, setShow] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  return (
    <span className={clsx("relative block", className)}>
      <span className="relative block">
        <input {...props} type={show ? "text" : "password"} aria-invalid={!!err} data-own-check=""
          className={clsx("input w-full", err && "!border-rose-400 !ring-rose-100")} style={{ paddingRight: 42 }}
          onChange={(e) => { if (validate) { const m = passwordError(e.target.value); setErr(m); e.target.setCustomValidity(m ?? ""); } onChange?.(e); }} />
        <button type="button" onClick={() => setShow((v) => !v)} tabIndex={-1}
          aria-label={show ? "Ẩn mật khẩu" : "Hiện mật khẩu"} title={show ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
          className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
          {show ? <EyeOff size={17} /> : <Eye size={17} />}
        </button>
      </span>
      {err && <span className="mt-1 block text-xs font-medium text-rose-600">{err}</span>}
    </span>
  );
}
