import { currentUser } from "@/lib/auth/session";
import { can, type Action } from "@/lib/auth/permissions";
import type { Sheet } from "@/lib/xlsx";

export async function canLead(perm: Action) {
  return can((await currentUser())?.role, perm);
}

export const LEAD_HEAD = ["STT", "Ngày đăng ký", "Họ tên học sinh", "Ngày sinh", "Giới tính", "Trường đang học", "Địa chỉ", "SĐT học sinh", "Họ tên phụ huynh", "Quan hệ", "SĐT phụ huynh", "Khóa học quan tâm", "Nguồn đăng ký", "Sale phụ trách"];

/** File mẫu nhập data: đúng tên cột mà bộ đọc nhận (viết tắt SĐT). */
export function leadTemplate(): Sheet[] {
  return [{
    name: "Học sinh đăng ký", widths: [6, 14, 24, 12, 11, 22, 28, 14, 24, 12, 14, 20, 14, 14], headerRows: [1], freeze: 1,
    rows: [LEAD_HEAD, [1, "01/12/2026", "Nguyễn Văn A (ví dụ, xóa dòng này)", "20/05/2012", "Nam", "THCS Nguyễn Du", "Quận 1, TP.HCM", "0901234567", "Nguyễn Thị B", "Mẹ", "0912345678", "HSK 1", "Facebook", ""]],
  }];
}
