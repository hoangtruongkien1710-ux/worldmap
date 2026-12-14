"use client";

import { createContext, isValidElement, useActionState, useContext, useEffect, useLayoutEffect, useRef, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { Check, MoreVertical, X } from "lucide-react";
import { fieldMax, INPUT_MAX, TEXTAREA_MAX } from "@/lib/validate";

export type ActionResult = { ok: boolean; error?: string; field?: string; message?: string; at?: number };
export type FormAction = (prev: ActionResult, formData: FormData) => Promise<ActionResult>;

const CloseCtx = createContext<() => void>(() => {});
const InModalCtx = createContext(false);
/** Ô đang bị báo lỗi sau khi lưu (tên ô + lời nhắn) để Field hiện lỗi ngay dưới ô đó. */
const FieldErrCtx = createContext<{ field?: string; error?: string }>({});

/** Gửi form bằng JS để React không tự xóa các ô đã nhập khi máy chủ báo lỗi. */
export function useKeepValuesSubmit(dispatch: (fd: FormData) => void, pending?: boolean, result?: unknown) {
  const [, start] = useTransition();
  // Chặn bấm 2 lần liền (double-click) gửi 2 lần trước khi nút kịp chuyển "Đang lưu…".
  const busy = useRef(false);
  useEffect(() => { if (!pending) busy.current = false; }, [pending, result]);
  return (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (pending !== undefined) {
      if (busy.current) return;
      busy.current = true;
    }
    const fd = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
    start(() => dispatch(fd));
  };
}
export const useCloseModal = () => useContext(CloseCtx);

const SIZE = { sm: "max-w-md", md: "max-w-xl", lg: "max-w-3xl", xl: "max-w-5xl" };

/** Nút mở popup. Popup gắn vào body nên vẫn mở được khi nằm trong menu ⋮. */
export function ModalButton({
  label, icon, title, subtitle, size = "md", variant = "btn", children, className,
}: {
  label: React.ReactNode; icon?: React.ReactNode; title: React.ReactNode; subtitle?: React.ReactNode;
  size?: keyof typeof SIZE; variant?: "btn" | "primary" | "menu" | "danger-menu" | "link" | "bare"; children: React.ReactNode; className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  const close = () => setOpen(false);
  const cls = {
    btn: "btn",
    primary: "btn btn-primary",
    menu: "flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-50",
    "danger-menu": "flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-rose-600 hover:bg-rose-50",
    link: "inline-flex items-center gap-1 text-sm font-semibold text-brand-600 hover:underline",
    bare: "",
  }[variant];
  return (
    <>
      <button type="button" className={clsx(cls, className)} onClick={() => setOpen(true)}>{icon}{label}</button>
      {mounted && createPortal(
        <dialog
          ref={ref}
          onClose={close}
          onClick={(e) => { if (e.target === ref.current) close(); }}
          className={clsx("m-auto w-[calc(100%-1.5rem)] overflow-hidden rounded-3xl bg-white p-0 text-slate-800 shadow-2xl backdrop:bg-slate-900/40 backdrop:backdrop-blur-[2px]", SIZE[size])}
        >
          {open && (
            <CloseCtx.Provider value={close}><InModalCtx.Provider value={true}>
              <div className="flex items-start justify-between gap-4 border-b border-brand-100/70 bg-gradient-to-r from-brand-50 via-white to-white px-6 py-5">
                <div className="flex items-start gap-3.5">
                  {icon && <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-brand-500 text-white shadow-md shadow-brand-500/25 [&>svg]:h-5 [&>svg]:w-5">{icon}</span>}
                  <div className="pt-0.5">
                    <h3 className="text-lg font-extrabold leading-snug tracking-tight text-slate-900">{title}</h3>
                    {subtitle && <p className="mt-1 text-sm leading-relaxed text-slate-500">{subtitle}</p>}
                  </div>
                </div>
                <button type="button" onClick={close} className="rounded-xl p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600" aria-label="Đóng"><X size={18} /></button>
              </div>
              <div className="max-h-[75vh] overflow-y-auto px-6 py-6">{children}</div>
            </InModalCtx.Provider></CloseCtx.Provider>
          )}
        </dialog>,
        document.body,
      )}
    </>
  );
}

/**
 * Form trong popup: gọi server action, báo lỗi tại chỗ, thành công thì đóng popup và tải lại dữ liệu.
 * Khi lỗi: giữ nguyên mọi ô đã nhập, chỉ tô đỏ + hiện lời nhắn ở đúng ô sai (nếu máy chủ chỉ ra ô).
 */
const TEXT_TYPES = new Set(["text", "search", "tel", "email", "url"]);
const DOUBLE_SPACE = / {2,}/;
const DOUBLE_SPACE_MSG = "Không được gõ 2 dấu cách liền nhau.";

const dmy = (v: string) => (/^\d{4}-\d{2}-\d{2}$/.test(v) ? v.split("-").reverse().join("/") : Number.isFinite(Number(v)) ? Number(v).toLocaleString("vi-VN") : v);

/** Thông báo kiểm tra của trình duyệt bằng tiếng Việt (không phụ thuộc ngôn ngữ máy). */
export function viValidity(el: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement): string | null {
  const v = el.validity;
  if (v.valid || v.customError) return null;
  if (v.valueMissing) return el instanceof HTMLSelectElement || (el instanceof HTMLInputElement && ["checkbox", "radio", "file"].includes(el.type)) ? "Vui lòng chọn mục này." : "Vui lòng nhập ô này.";
  if (v.badInput) return el.type === "date" ? "Ngày không hợp lệ." : "Vui lòng nhập số.";
  if (v.rangeUnderflow) return `Giá trị nhỏ nhất là ${dmy((el as HTMLInputElement).min)}.`;
  if (v.rangeOverflow) return `Giá trị lớn nhất là ${dmy((el as HTMLInputElement).max)}.`;
  if (v.stepMismatch) return "Giá trị không hợp lệ (sai bước nhảy).";
  if (v.typeMismatch) return el.type === "email" ? "Email không hợp lệ." : "Giá trị không đúng dạng.";
  if (v.tooShort) return `Cần ít nhất ${(el as HTMLInputElement).minLength} ký tự.`;
  if (v.tooLong) return `Tối đa ${(el as HTMLInputElement).maxLength} ký tự.`;
  if (v.patternMismatch) return el.title || "Giá trị không đúng định dạng.";
  return null;
}

function viInvalid(e: React.FormEvent<HTMLFormElement>) {
  const t = e.target as HTMLInputElement;
  const msg = viValidity(t);
  if (msg) { t.setCustomValidity(msg); t.setAttribute("data-vi-msg", ""); }
}

export function ActionForm({
  action, children, submitLabel = "Lưu", danger, className, keepOpen,
}: { action: FormAction; children: React.ReactNode; submitLabel?: string; danger?: boolean; className?: string; keepOpen?: boolean }) {
  const [state, run, pending] = useActionState(action, { ok: false });
  const submit = useKeepValuesSubmit(run, pending, state);
  const close = useCloseModal();
  const inModal = useContext(InModalCtx);
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const handled = useRef<ActionResult | null>(null);
  const [bad, setBad] = useState<string | undefined>();
  const [inline, setInline] = useState(false);
  useEffect(() => {
    if (state.ok && handled.current !== state) {
      handled.current = state;
      router.refresh();
      if (keepOpen) form.current?.reset();
      else close();
    }
  }, [state, close, router, keepOpen]);
  // Lỗi mới từ máy chủ: đánh dấu ô sai, đưa con trỏ tới ô đó.
  useEffect(() => {
    const f = form.current;
    if (!f) return;
    f.querySelectorAll("[data-bad]").forEach((el) => { el.removeAttribute("aria-invalid"); el.removeAttribute("data-bad"); });
    const name = !state.ok ? state.field : undefined;
    setBad(name);
    if (!name) return;
    const found = f.elements.namedItem(name);
    const el = found instanceof RadioNodeList ? (found[0] as HTMLElement | undefined) : (found as HTMLElement | null);
    if (!el) return;
    el.setAttribute("aria-invalid", "true");
    el.setAttribute("data-bad", "");
    el.scrollIntoView({ block: "center", behavior: "smooth" });
    el.focus({ preventScroll: true });
  }, [state]);
  // Ô chữ chưa khai báo maxLength: gắn theo tiêu chuẩn chung (validate.ts) để không gõ quá được.
  useEffect(() => {
    form.current?.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("input, textarea").forEach((el) => {
      if (el.maxLength > 0 || (el instanceof HTMLInputElement && !TEXT_TYPES.has(el.type))) return;
      el.maxLength = fieldMax(el.name) ?? (el.tagName === "TEXTAREA" ? TEXTAREA_MAX : INPUT_MAX);
    });
  }, []);
  useLayoutEffect(() => { setInline(!!bad && !!form.current?.querySelector(`[data-field-error="${CSS.escape(bad)}"]`)); }, [bad]);
  // Sửa lại ô sai thì bỏ đánh dấu.
  const onInput = (e: React.FormEvent<HTMLFormElement>) => {
    const t = e.target as HTMLInputElement;
    if (t.hasAttribute("data-vi-msg")) { t.setCustomValidity(""); t.removeAttribute("data-vi-msg"); }
    // Mọi ô chữ: không cho gõ 2 dấu cách liền nhau, báo ngay (ô tên/mật khẩu tự kiểm riêng).
    if ((t.tagName === "TEXTAREA" || (t.tagName === "INPUT" && TEXT_TYPES.has(t.type))) && !t.hasAttribute("data-own-check")) {
      const two = DOUBLE_SPACE.test(t.value);
      t.setCustomValidity(two ? DOUBLE_SPACE_MSG : "");
      if (two) t.reportValidity();
    }
    if (bad && t.name === bad) {
      t.removeAttribute("aria-invalid"); t.removeAttribute("data-bad");
      setBad(undefined);
    }
  };
  return (
    <form ref={form} onSubmit={submit} onInput={onInput} onChange={onInput} onInvalidCapture={viInvalid} className={clsx("space-y-5", className)}>
      <FieldErrCtx.Provider value={{ field: bad, error: state.error }}>{children}</FieldErrCtx.Provider>
      {state.error && !(bad && inline) && (!state.field || bad) && <div className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{state.error}</div>}
      {state.ok && state.message && <div className="rounded-xl bg-green-50 px-3 py-2 text-sm text-green-700">{state.message}</div>}
      <div className={clsx("mt-2 flex justify-end gap-3 border-t border-slate-100 bg-slate-50/80 px-6 py-4", inModal ? "-mx-6 -mb-6" : "-mx-4 -mb-4 rounded-b-2xl")}>
        <button type="button" className="btn px-5" onClick={close}><X size={15} />Hủy</button>
        <button type="submit" disabled={pending} className={clsx("btn px-5", danger ? "border-rose-600 bg-rose-600 text-white hover:bg-rose-700" : "btn-primary")}>
          <Check size={15} />{pending ? "Đang lưu…" : submitLabel}
        </button>
      </div>
    </form>
  );
}

/** Popup xác nhận xóa / thao tác không hoàn tác. */
export function ConfirmButton({ label, icon, title, message, action, confirmLabel = "Xóa", variant = "danger-menu", className }: {
  label: React.ReactNode; icon?: React.ReactNode; title: string; message: React.ReactNode; action: FormAction; confirmLabel?: string;
  variant?: "btn" | "menu" | "danger-menu" | "bare"; className?: string;
}) {
  return (
    <ModalButton label={label} icon={icon} title={title} size="sm" variant={variant} className={className}>
      <ActionForm action={action} submitLabel={confirmLabel} danger>
        <div className="text-sm text-slate-600">{message}</div>
      </ActionForm>
    </ModalButton>
  );
}

/** Menu ⋮ trên mỗi dòng. Các mục luôn được giữ trong DOM để popup con không bị mất khi menu đóng. */
export function RowMenu({ children, label }: { children: React.ReactNode; label?: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [open]);
  return (
    <div ref={ref} className="relative inline-block text-left">
      <button type="button" onClick={() => setOpen((v) => !v)} className={label ? "btn" : "rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"} aria-label="Thao tác">
        {label ?? <MoreVertical size={17} />}
      </button>
      <div onClick={() => setOpen(false)} className={clsx("absolute right-0 z-30 mt-1 w-52 rounded-xl border border-slate-100 bg-white p-1 shadow-xl", !open && "hidden")}>
        {children}
      </div>
    </div>
  );
}

/* ---------- Ô nhập liệu dùng chung ---------- */

export function Field({ label, hint, children, className, name }: { label: string; hint?: string; children: React.ReactNode; className?: string; name?: string }) {
  const err = useContext(FieldErrCtx);
  const own = name ?? (isValidElement<{ name?: string }>(children) ? children.props.name : undefined);
  const show = !!own && err.field === own && err.error;
  return (
    <label className={clsx("block", className)}>
      <span className="mb-1.5 block text-sm font-semibold text-slate-700">{label}</span>
      {children}
      {show ? <span data-field-error={own} className="mt-1 block text-xs font-semibold text-rose-600">{err.error}</span>
        : hint && <span className="mt-1 block text-xs text-slate-400">{hint}</span>}
    </label>
  );
}

export function Grid({ children, cols = 2 }: { children: React.ReactNode; cols?: 2 | 3 }) {
  return <div className={clsx("grid gap-3", cols === 2 ? "sm:grid-cols-2" : "sm:grid-cols-3")}>{children}</div>;
}
