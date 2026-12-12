import { canLead } from "@/lib/leads/export";
import { BOARD_STATUS, loadBoard } from "@/lib/leads/board";
import { readRange } from "@/lib/leads/range";
import { todayVN } from "@/lib/dates";
import { xlsxResponse } from "@/lib/xlsx";

/** Xuất bảng sĩ số (khóa × sale). */
export async function GET(req: Request) {
  if (!(await canLead("lead.view"))) return new Response("Không có quyền", { status: 403 });
  const sp = new URL(req.url).searchParams;
  const { from, to } = readRange(sp.get("tu") ?? undefined, sp.get("den") ?? undefined);
  const { rows, sales, totals } = await loadBoard(from, to);
  const head = ["Khóa học", "Tên khóa", "Tối đa", "Đang chờ", "Đã vào lớp", "Sĩ số hiện tại", "Tình trạng", ...sales.flatMap((s) => [`${s.name} - SL`, `${s.name} - DT`]), "Tổng SL", "Tổng DT"];
  const body: (string | number)[][] = rows.map((r) => {
    const ms = Object.values(r.bySale);
    return [r.code, r.name, r.max || "", r.waiting, r.placed, r.current, BOARD_STATUS[r.status].label, ...sales.flatMap((s) => [r.bySale[s.id]?.sl ?? 0, r.bySale[s.id]?.dt ?? 0]), ms.reduce((a, m) => a + m.sl, 0), ms.reduce((a, m) => a + m.dt, 0)];
  });
  const pad = ["", "", "", "", "", "", ""];
  const all = (k: "sl" | "dt" | "paid") => sales.reduce((s, x) => s + totals[x.id][k], 0);
  body.push(["Tổng", ...pad.slice(1), ...sales.flatMap((s) => [totals[s.id].sl, totals[s.id].dt]), all("sl"), all("dt")]);
  body.push(["Đã thanh toán", ...pad.slice(1), ...sales.flatMap((s) => ["", totals[s.id].paid]), "", all("paid")]);
  body.push(["Công nợ", ...pad.slice(1), ...sales.flatMap((s) => ["", totals[s.id].dt - totals[s.id].paid]), "", all("dt") - all("paid")]);
  return xlsxResponse(`bang-si-so-${todayVN()}.xlsx`, [{ name: "Sĩ số", rows: [head, ...body], headerRows: [1], freeze: 1, widths: [14, 28, 8, 9, 10, 13, 16, ...sales.flatMap(() => [7, 13]), 9, 14] }]);
}
