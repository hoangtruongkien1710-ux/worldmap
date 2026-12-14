/** Quy tắc nhập liệu dùng chung cho giao diện (báo lỗi ngay khi gõ) và máy chủ (kiểm lại khi lưu). */

export const NAME_MAX = 40;

/** Họ tên người (học viên, phụ huynh, thành viên): tối đa 40 ký tự, không có 2 dấu cách liền nhau. Trả về câu báo lỗi hoặc null. */
export function nameError(v: string, label = "Họ tên"): string | null {
  if (v.length > NAME_MAX) return `${label} tối đa ${NAME_MAX} ký tự (đang có ${v.length}).`;
  if (/\s{2,}/.test(v)) return `${label} không được có 2 dấu cách liền nhau.`;
  // Chỉ chữ cái (có dấu), dấu cách và . - ' (VD: "Nguyễn Thị A.", "O'Brien"); chặn emoji, số, ký hiệu.
  if (/[^\p{L}\p{M}\s.'’-]/u.test(v)) return `${label} chỉ gồm chữ cái, dấu cách và dấu . - ' (không dùng số, emoji, ký hiệu).`;
  return null;
}

export const PASSWORD_MIN = 8;

/** Mật khẩu: ít nhất 8 ký tự, không có dấu cách. */
export function passwordError(v: string): string | null {
  if (/\s/.test(v)) return "Mật khẩu không được có dấu cách.";
  if (v.length > 0 && v.length < PASSWORD_MIN) return `Mật khẩu cần ít nhất ${PASSWORD_MIN} ký tự.`;
  return null;
}

/* ---- Tiêu chuẩn độ dài ô chữ (dùng chung: ô nhập tự gắn maxLength, máy chủ kiểm lại) ---- */

/** Ô nhập một dòng không khai báo riêng: tối đa 200 ký tự. Ô nhiều dòng: 1000. Máy chủ: 2000 (lưới an toàn). */
export const INPUT_MAX = 200;
export const TEXTAREA_MAX = 1000;
export const SERVER_MAX = 2000;

/** Độ dài tối đa theo tên ô (khớp mọi form). Ô nào cần chặt hơn thì khai báo ở đây. */
export const FIELD_MAX: Record<string, number> = {
  note: 200, cancelReason: 200, reason: 200, result: 200, nextAction: 200, txnRef: 50,
  description: 200, counterparty: 100, taughtContent: 500, homework: 500,
  phone: 15, parentPhone: 15, studentPhone: 15, "center.phone": 30,
  school: 100, address: 200, interestText: 200, preferredTime: 100, position: 60,
  bankName: 60, "bank.name": 60, accountNo: 30, "bank.accountNo": 30, "bank.bin": 10, "bank.accountName": 60, taxCode: 20,
  "center.name": 100, "center.sidebarTitle": 40, "center.tagline": 100, "center.address": 200, "center.hours": 100, "center.thankYou": 500,
  q: 100, username: 40, url: 500, title: 120,
};

/** Độ dài tối đa của một ô theo tên (ô ghi chú từng học viên `note_<id>` tính như `note`). */
export function fieldMax(name: string): number | undefined {
  return FIELD_MAX[name] ?? FIELD_MAX[name.replace(/_.*$/, "")];
}

/** Ô số điện thoại: 8–15 chữ số, cho phép dấu + đầu, dấu cách, dấu chấm. */
export const PHONE_FIELDS = new Set(["phone", "parentPhone", "studentPhone", "center.phone"]);
export function phoneError(v: string): string | null {
  if (!v) return null;
  if (!/^\+?[0-9 .]+$/.test(v)) return "Số điện thoại chỉ gồm chữ số (có thể có dấu + ở đầu).";
  const digits = v.replace(/\D/g, "").length;
  if (digits < 8 || digits > 15) return `Số điện thoại cần 8–15 chữ số (đang có ${digits}).`;
  return null;
}