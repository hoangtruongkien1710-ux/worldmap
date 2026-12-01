import { canLead } from "@/lib/leads/export";
import { WAIT_HEAD } from "@/lib/leads/wait-import";
import { xlsxResponse } from "@/lib/xlsx";

/** File mẫu cho sale nhập học viên chờ lớp. */
export async function GET() {
  if (!(await canLead("lead.work"))) return new Response("Không có quyền", { status: 403 });
  return xlsxResponse("mau-hoc-vien-cho-lop.xlsx", [{
    name: "Học viên chờ lớp", widths: [6, 24, 12, 10, 22, 14, 24, 12, 14, 18, 14, 18, 22], headerRows: [1], freeze: 1,
    rows: [WAIT_HEAD, [1, "Nguyễn Văn A (ví dụ, xóa dòng này)", "20/05/2012", "Nam", "THCS Nguyễn Du", "0901234567", "Nguyễn Thị B", "Mẹ", "0912345678", "HSK 1", 3715000, "Tối 2-4-6", ""]],
  }]);
}
