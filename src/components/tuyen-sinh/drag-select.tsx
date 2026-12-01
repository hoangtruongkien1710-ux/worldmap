"use client";

import { useEffect, useRef } from "react";

/**
 * Bọc bảng: nhấn giữ chuột ở cột STT rồi quét xuống để chọn nhiều dòng (dòng được chọn đổi màu bằng CSS).
 * Dòng đầu tiên quyết định chọn hay bỏ chọn cho cả lượt quét. Ô tick vẫn dùng bình thường.
 */
export function DragSelect({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    let mode: boolean | null = null;
    const box = (el: EventTarget | null) => (el as HTMLElement | null)?.closest("tr")?.querySelector<HTMLInputElement>("input[name=leadIds]") ?? null;
    const set = (cb: HTMLInputElement | null, v: boolean) => {
      if (cb && cb.checked !== v) { cb.checked = v; cb.dispatchEvent(new Event("change", { bubbles: true })); }
    };
    const down = (e: MouseEvent) => {
      if (e.button !== 0 || !(e.target as HTMLElement).closest("td.sel")) return;
      const cb = box(e.target);
      if (!cb) return;
      e.preventDefault();
      mode = !cb.checked;
      set(cb, mode);
    };
    const move = (e: MouseEvent) => { if (mode !== null && (e.target as HTMLElement).closest("td")) set(box(e.target), mode); };
    const up = () => { mode = null; };
    root.addEventListener("mousedown", down);
    root.addEventListener("mousemove", move);
    window.addEventListener("mouseup", up);
    return () => { root.removeEventListener("mousedown", down); root.removeEventListener("mousemove", move); window.removeEventListener("mouseup", up); };
  }, []);
  return <div ref={ref}>{children}</div>;
}
