import { canLead } from "@/lib/leads/export";
import { BOARD_STATUS, loadBoard } from "@/lib/leads/board";
import { todayVN } from "@/lib/dates";
import { xlsxResponse } from "@/lib/xlsx";

/** Xuất bảng sĩ số (khóa × sale). */
export async function GET(req: Request) {
  if (!(await canLead("lead.view"))) return new Response("Không có quyền", { status: 403 });
  const den = new URL(req.url).searchParams.get("den") ?? undefined;
  const { rows, sales } = await loadBoard(den && /^\d{4}-\d{2}-\d{2}$/.test(den) ? den : undefined);
  const head = ["Khóa học", "Tên khóa", "Tối thiểu", "Tối đa", "Đang chờ", "Đã xếp lớp", "Sĩ số hiện tại", "Tình trạng", ...sales.map((s) => s.name)];
  const body = rows.map((r) => [r.code, r.name, r.min || "", r.max || "", r.waiting, r.placed, r.current, BOARD_STATUS[r.status].label, ...sales.map((s) => r.bySale[s.id] ?? 0)]);
  const sum = (i: number) => body.reduce((t, r) => t + (Number(r[i]) || 0), 0);
  body.push(["Tổng", "", "", sum(3), sum(4), sum(5), sum(6), "", ...sales.map((_, i) => sum(8 + i))]);
  return xlsxResponse(`bang-si-so-${todayVN()}.xlsx`, [{ name: "Sĩ số", rows: [head, ...body], headerRows: [1], freeze: 1, widths: [12, 28, 10, 10, 10, 11, 13, 16, ...sales.map(() => 9)] }]);
}
