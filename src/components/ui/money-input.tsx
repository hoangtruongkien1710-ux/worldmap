"use client";

import { useState } from "react";
import clsx from "clsx";

const fmt = (s: string) => (s ? Number(s).toLocaleString("vi-VN") : "");

/** Ô nhập tiền: tự thêm dấu chấm, chỉ nhận số không âm, cảnh báo ngay khi gõ dấu trừ / chữ. */
export function MoneyInput({ name, defaultValue, required, placeholder, className, label = "Số tiền" }: {
  name: string; defaultValue?: number | string | null; required?: boolean; placeholder?: string; className?: string; label?: string;
}) {
  const [v, setV] = useState(defaultValue === null || defaultValue === undefined || defaultValue === "" ? "" : String(defaultValue).replace(/\D/g, ""));
  const [warn, setWarn] = useState("");
  const [neg, setNeg] = useState(false);
  const change = (el: HTMLInputElement) => {
    const raw = el.value;
    const digits = raw.replace(/\D/g, "").replace(/^0+(?=\d)/, "").slice(0, 12);
    // Gõ số âm: giữ dấu trừ trên ô và CHẶN lưu (không tự bỏ dấu, tránh lưu nhầm thành số dương).
    const minus = /^\s*-/.test(raw);
    setNeg(minus);
    const msg = minus ? `${label} không được âm. Xóa dấu trừ hoặc dùng phiếu ngược chiều (VD phiếu chi thay phiếu thu).` : "";
    el.setCustomValidity(msg);
    // Cảnh báo giữ lại tới khi xóa trắng ô, để người nhập kịp thấy.
    setWarn((prev) => (minus ? msg : /[^\d.\s,đ-]/.test(raw) ? `${label} chỉ gồm chữ số.` : digits && !prev.includes("không được âm") ? prev : ""));
    setV(digits);
  };
  return (
    <>
      <input name={name} data-own-check="" inputMode="numeric" autoComplete="off" value={(neg ? "-" : "") + fmt(v)} onChange={(e) => change(e.target)} required={required}
        placeholder={placeholder} aria-invalid={warn ? true : undefined} className={clsx("input", className)} />
      {warn && <span className="mt-1 block text-xs font-semibold text-rose-600">{warn}</span>}
    </>
  );
}
