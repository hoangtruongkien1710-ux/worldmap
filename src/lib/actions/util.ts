import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import type { ActionResult } from "@/components/ui/modal";
import { fieldMax, nameError, phoneError, PHONE_FIELDS, SERVER_MAX } from "@/lib/validate";

/** Lỗi nghiệp vụ: hiện nguyên văn cho người dùng. `field` = tên ô bị sai để form đánh dấu đúng ô đó. */
export class UserError extends Error {
  constructor(message: string, public field?: string) { super(message); }
}

/** Bọc server action: bắt lỗi thành thông báo tiếng Việt, tải lại các trang liên quan. */
export async function run(fn: () => Promise<string | void>, paths: string[] = ["/"]): Promise<ActionResult> {
  try {
    const message = await fn();
    for (const p of paths) revalidatePath(p, "layout");
    return { ok: true, message: message || undefined, at: Date.now() };
  } catch (e) {
    if (e instanceof Error && e.name === "CashShortError") return { ok: false, error: e.message, field: "amount", at: Date.now() };
    if (e instanceof Error && e.name === "BookLockedError") return { ok: false, error: e.message, at: Date.now() };
    if (e instanceof Error && e.name === "PayError") return { ok: false, error: e.message, field: (e as Error & { field?: string }).field, at: Date.now() };
    if (e instanceof UserError) return { ok: false, error: e.message, field: e.field, at: Date.now() };
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      const f = String((e.meta?.target as string[] | string | undefined) ?? "");
      const what = f.includes("username") ? "Tên đăng nhập" : f.includes("name") ? "Tên" : "Mã";
      const field = f.includes("username") ? "username" : f.includes("name") ? "name" : "code";
      return { ok: false, error: `${what} này đã tồn tại, hãy chọn ${what.toLowerCase()} khác.`, field, at: Date.now() };
    }
    if (e instanceof Error && e.message.includes("không có quyền")) return { ok: false, error: e.message, at: Date.now() };
    console.error(e);
    return { ok: false, error: explain(e), at: Date.now() };
  }
}

/** Lỗi ngoài dự kiến → câu tiếng Việt nói rõ nguyên nhân thường gặp, thay cho "có lỗi, hãy thử lại". */
function explain(e: unknown): string {
  if (e instanceof Prisma.PrismaClientKnownRequestError) {
    switch (e.code) {
      case "P2000": return "Có ô nhập quá dài so với cho phép. Hãy rút gọn nội dung rồi lưu lại.";
      case "P2003": return "Dữ liệu liên quan không còn (VD: khóa học, phòng hoặc giáo viên vừa bị xóa). Tải lại trang rồi chọn lại.";
      case "P2011": return "Còn ô bắt buộc chưa nhập. Kiểm tra các ô có dấu * rồi lưu lại.";
      case "P2020": return "Có ô số nhập quá lớn. Kiểm tra lại học phí, số buổi, sĩ số.";
      case "P2025": return "Không tìm thấy dữ liệu cần sửa, có thể đã bị người khác xóa. Tải lại trang.";
    }
    return `Không lưu được dữ liệu (mã lỗi ${e.code}). Hãy chụp màn hình gửi quản trị.`;
  }
  if (e instanceof Prisma.PrismaClientValidationError) return "Có ô nhập không hợp lệ hoặc số quá lớn. Kiểm tra lại các ô số và ô ngày.";
  if (e instanceof Prisma.PrismaClientInitializationError || e instanceof Prisma.PrismaClientRustPanicError) return "Không kết nối được cơ sở dữ liệu. Thử lại sau ít phút hoặc báo quản trị.";
  if (e instanceof RangeError) return "Có ô ngày hoặc số không hợp lệ. Kiểm tra lại rồi lưu.";
  return "Có lỗi khi lưu chưa rõ nguyên nhân. Hãy chụp màn hình và báo quản trị.";
}

/* ---- Đọc form ---- */
/** Đọc ô chữ (bỏ khoảng trắng đầu/cuối). Mọi ô chữ đều không được có 2 dấu cách liền nhau. */
export const str = (f: FormData, k: string) => {
  const v = String(f.get(k) ?? "").trim();
  if (/ {2,}/.test(v)) throw new UserError("Không được gõ 2 dấu cách liền nhau.", k);
  const max = fieldMax(k) ?? SERVER_MAX;
  if (v.length > max) throw new UserError(`Ô này tối đa ${max} ký tự (đang có ${v.length}). Hãy rút gọn.`, k);
  if (PHONE_FIELDS.has(k)) { const e = phoneError(v); if (e) throw new UserError(e, k); }
  return v;
};
export const opt = (f: FormData, k: string) => str(f, k) || null;
export function req(f: FormData, k: string, label: string) {
  const v = str(f, k);
  if (!v) throw new UserError(`Vui lòng nhập ${label}.`, k);
  return v;
}
/** Họ tên người: tối đa 40 ký tự, không có 2 dấu cách liền nhau. `label` viết hoa chữ đầu, VD "Họ tên học viên". */
export function personName(f: FormData, k: string, label: string, required: true): string;
export function personName(f: FormData, k: string, label: string, required?: false): string | null;
export function personName(f: FormData, k: string, label: string, required = false) {
  const v = str(f, k);
  if (!v) {
    if (required) throw new UserError(`Vui lòng nhập ${label.toLowerCase()}.`, k);
    return null;
  }
  const e = nameError(v, label);
  if (e) throw new UserError(e, k);
  return v;
}
const NUM_LABEL: Record<string, string> = {
  unitPrice: "Học phí", listedPrice: "Học phí niêm yết", amount: "Số tiền", counted: "Số tiền đếm được", maxStudents: "Sĩ số tối đa",
  totalSessions: "Số buổi", percentDiscount: "Giảm giá (%)", sessionsMin: "Số buổi", sessionsMax: "Số buổi", classSizeMin: "Sĩ số", classSizeMax: "Sĩ số", order: "Thứ tự",
};
/** Cột số nguyên trong CSDL chứa tối đa ~2,1 tỷ; chặn trước để báo lỗi rõ ràng. */
const INT_MAX = 2_000_000_000;
/** Đọc số nguyên (bỏ dấu chấm ngăn cách). Mặc định không nhận số âm. */
export function int(f: FormData, k: string, label?: string, allowNegative = false): number | null {
  const name = label ?? NUM_LABEL[k] ?? "Giá trị";
  const raw = str(f, k).replace(/[.\s,đ]/g, "");
  if (!raw) {
    if (label) throw new UserError(`Vui lòng nhập ${label}.`, k);
    return null;
  }
  const n = Number(raw);
  if (!Number.isFinite(n) || !Number.isInteger(n)) throw new UserError(`${name} phải là số nguyên.`, k);
  if (n < 0 && !allowNegative) throw new UserError(`${name} không được âm.`, k);
  if (Math.abs(n) > INT_MAX) throw new UserError(`${name} quá lớn (tối đa ${INT_MAX.toLocaleString("vi-VN")}).`, k);
  return n;
}
export function day(f: FormData, k: string, label: string) {
  const v = str(f, k);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) throw new UserError(`Vui lòng chọn ${label}.`, k);
  return v;
}
export function time(f: FormData, k: string, label: string) {
  const v = str(f, k);
  if (!/^\d{2}:\d{2}$/.test(v)) throw new UserError(`Giờ ${label} không hợp lệ.`, k);
  return v;
}

export async function audit(actorId: string, action: string, entity: string, entityId?: string, detail?: unknown) {
  await db.auditLog.create({ data: { actorId, action, entity, entityId, detail: detail as never } });
}
