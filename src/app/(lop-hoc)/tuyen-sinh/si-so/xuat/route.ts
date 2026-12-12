import { canLead } from "@/lib/leads/export";
import { BOARD_STATUS, loadBoard } from "@/lib/leads/board";
import { fmtDate, todayVN } from "@/lib/dates";
import { xlsxResponse } from "@/lib/xlsx";

/** Xuất bảng sĩ số theo lớp (mỗi lớp một hàng + hàng "Chưa xếp lớp" của khóa) × sale. */
export async function GET(req: Request) {
  if (!(await canLead("lead.view"))) return new Response("Không có quyền", { status: 403 });
  const den = new URL(req.url).searchParams.get("den") ?? undefined;
  const { rows, sales, totals } = await loadBoard(den && /^\d{4}-\d{2}-\d{2}$/.test(den) ? den : undefined);
  const head = ["Khóa học", "Tên khóa", "Lớp học", "Lịch học", "Khai giảng", "Kết thúc", "Tối đa", "Sĩ số hiện tại", "Tình trạng", ...sales.flatMap((s) => [`${s.name} - SL`, `${s.name} - DT`]), "Tổng SL", "Tổng DT"];
  const body: (string | number)[][] = rows.map((r) => {
    const ms = Object.values(r.bySale);
    const k = r.cls;
    return [r.code, r.name, k ? k.code : "Chưa xếp lớp", k?.schedule ?? "", k ? fmtDate(k.start) : "", k?.end ? fmtDate(k.end) : "", r.kind === "class" ? r.max || "" : "", r.current,
      r.kind === "class" ? BOARD_STATUS[r.status].label : "Đang chờ xếp lớp", ...sales.flatMap((s) => [r.bySale[s.id]?.sl ?? 0, r.bySale[s.id]?.dt ?? 0]), ms.reduce((a, m) => a + m.sl, 0), ms.reduce((a, m) => a + m.dt, 0)];
  });
  const pad = Array(9).fill("");
  const all = (k: "sl" | "dt" | "paid") => sales.reduce((s, x) => s + totals[x.id][k], 0);
  body.push(["Tổng", ...pad.slice(1), ...sales.flatMap((s) => [totals[s.id].sl, totals[s.id].dt]), all("sl"), all("dt")]);
  body.push(["Đã thanh toán", ...pad.slice(1), ...sales.flatMap((s) => ["", totals[s.id].paid]), "", all("paid")]);
  body.push(["Công nợ", ...pad.slice(1), ...sales.flatMap((s) => ["", totals[s.id].dt - totals[s.id].paid]), "", all("dt") - all("paid")]);
  return xlsxResponse(`bang-si-so-${todayVN()}.xlsx`, [{ name: "Sĩ số", rows: [head, ...body], headerRows: [1], freeze: 1, widths: [14, 24, 16, 18, 11, 11, 8, 12, 18, ...sales.flatMap(() => [7, 13]), 9, 14] }]);
}