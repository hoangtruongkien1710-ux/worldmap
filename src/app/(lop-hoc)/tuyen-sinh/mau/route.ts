import { canLead, leadTemplate } from "@/lib/leads/export";
import { xlsxResponse } from "@/lib/xlsx";

/** Tải file Excel mẫu nhập data đăng ký. */
export async function GET() {
  if (!(await canLead("lead.manage"))) return new Response("Không có quyền", { status: 403 });
  return xlsxResponse("mau-data-dang-ky.xlsx", leadTemplate());
}
