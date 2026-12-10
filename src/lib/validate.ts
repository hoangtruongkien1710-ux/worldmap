/** Quy tắc nhập liệu dùng chung cho giao diện (báo lỗi ngay khi gõ) và máy chủ (kiểm lại khi lưu). */

export const NAME_MAX = 40;

/** Họ tên người (học viên, phụ huynh, thành viên): tối đa 40 ký tự, không có 2 dấu cách liền nhau. Trả về câu báo lỗi hoặc null. */
export function nameError(v: string, label = "Họ tên"): string | null {
  if (v.length > NAME_MAX) return `${label} tối đa ${NAME_MAX} ký tự (đang có ${v.length}).`;
  if (/\s{2,}/.test(v)) return `${label} không được có 2 dấu cách liền nhau.`;
  return null;
}

export const PASSWORD_MIN = 8;

/** Mật khẩu: ít nhất 8 ký tự, không có dấu cách. */
export function passwordError(v: string): string | null {
  if (/\s/.test(v)) return "Mật khẩu không được có dấu cách.";
  if (v.length > 0 && v.length < PASSWORD_MIN) return `Mật khẩu cần ít nhất ${PASSWORD_MIN} ký tự.`;
  return null;
}
