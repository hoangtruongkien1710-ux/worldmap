import Link from "next/link";
import { PageHeader } from "@/components/layout/app-shell";
import { ExportLink } from "@/components/accounting/export-link";
import { FilterForm } from "@/components/classes/filter-form";
import { guardPage } from "@/lib/auth/session";
import { loadBoard, type BoardRow, type BoardClass } from "@/lib/leads/board";
import { fmtDate } from "@/lib/dates";
import { PlaceCourseButton, loadPlaceClasses, loadWaiting } from "@/components/tuyen-sinh/place-button";

/** Màu cả hàng theo sĩ số so với sĩ số tối thiểu / tối đa: thiếu, đủ, thừa. */
const FILL: Record<"thieu" | "du" | "thua", { label: string; row: string; dot: string }> = {
  thieu: { label: "Lớp thiếu (chưa đủ sĩ số tối thiểu)", row: "[&>td]:!bg-amber-50", dot: "bg-amber-300" },
  du: { label: "Lớp đủ", row: "[&>td]:!bg-emerald-50", dot: "bg-emerald-300" },
  thua: { label: "Lớp thừa (vượt sĩ số tối đa)", row: "[&>td]:!bg-rose-50", dot: "bg-rose-300" },
};
const fill = (s: BoardRow["status"]) => (s === "over" ? "thua" : s === "need" ? "thieu" : "du");

/** Thời gian lớp tồn tại: khai giảng → buổi cuối (theo số buổi và lịch tuần), kèm số tháng. */
function period(k: BoardClass) {
  if (!k.end) return `từ ${fmtDate(k.start)} · học theo buổi`;
  const days = (Date.parse(k.end) - Date.parse(k.start)) / 86400000;
  const months = Math.max(0.5, Math.round((days / 30.44) * 2) / 2);
  return `${fmtDate(k.start)} → ${fmtDate(k.end)} · ${k.totalSessions} buổi ≈ ${String(months).replace(".", ",")} tháng`;
}
import { can } from "@/lib/auth/permissions";

export const metadata = { title: "Bảng sĩ số" };
export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ den?: string }> }) {
  const user = await guardPage("lead.view");
  const { den } = await searchParams;
  const until = den && /^\d{4}-\d{2}-\d{2}$/.test(den) ? den : undefined;
  const { rows, sales, totals } = await loadBoard(until);
  const manage = can(user.role, "lead.manage");
  const ids = [...new Set(rows.map((r) => r.courseId))];
  const [placeClasses, waitingAll] = manage ? await Promise.all([loadPlaceClasses(ids), loadWaiting(ids)]) : [[], []];
  const n = (v: number) => (v ? v.toLocaleString("vi-VN") : "");
  const sum = (k: "sl" | "dt" | "paid") => sales.reduce((s, x) => s + totals[x.id][k], 0);
  return (
    <>
      <PageHeader title="Bảng sĩ số các lớp đang tuyển sinh" subtitle="Mỗi lớp một hàng: sĩ số hiện tại = học viên đã xếp vào lớp đó / sĩ số tối đa của lớp. Học viên đã chốt chưa xếp lớp nằm ở hàng “Chưa xếp lớp” của khóa."
        actions={<ExportLink base="/tuyen-sinh/si-so" params={{ den: until }} />} />
      <FilterForm action="/tuyen-sinh/si-so" resetHref="/tuyen-sinh/si-so" active={!!until} className="card mb-4 flex flex-wrap items-end gap-3 p-3">
        <label className="block"><span className="mb-1 block text-xs font-semibold text-slate-500">Tính đến ngày chốt</span><input type="date" name="den" defaultValue={until} className="input" /></label>
      </FilterForm>
      <div className="xl-wrap">
        <table className="xl min-w-[900px]">
          <thead>
            <tr>
              <th rowSpan={2} className="xl-fix min-w-[130px]">Khóa học</th>
              <th rowSpan={2} className="min-w-[170px]">Lớp học</th>
              <th rowSpan={2} className="g1 min-w-[110px] text-center">Sĩ số hiện tại</th>
              {sales.map((s) => <th key={s.id} colSpan={2} className="g2 text-center">{s.name}</th>)}
              <th colSpan={2} className="g4 text-center">Tổng</th>
              {manage && <th rowSpan={2} />}
            </tr>
            <tr>
              {sales.map((s) => <><th key={s.id + "a"} className="g2 text-center">SL</th><th key={s.id + "b"} className="g2 text-right">DT</th></>)}
              <th className="g4 text-center">SL</th><th className="g4 text-right">DT</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={8 + sales.length * 2} className="py-8 text-center text-slate-500">Chưa có học viên chốt khóa.</td></tr>}
            {rows.map((r) => {
              const sl = Object.values(r.bySale).reduce((s, m) => s + m.sl, 0), dt = Object.values(r.bySale).reduce((s, m) => s + m.dt, 0);
              return (
                <tr key={r.key} className={r.kind === "class" ? FILL[fill(r.status)].row : ""}>
                  <td className="xl-fix font-semibold" style={{ borderLeft: `4px solid ${r.color}` }}>
                    <Link className="text-brand-700 hover:underline" href={`/tuyen-sinh/si-so/${r.code}`}>{r.name}</Link><div className="text-[11px] font-normal text-slate-500">{r.code}</div>
                  </td>
                  <td className="text-[11px] text-slate-600">
                    {r.cls ? (
                      <><Link href={`/lop-hoc/${encodeURIComponent(r.cls.code)}`} className="text-sm font-semibold text-brand-700 hover:underline">{r.cls.code}</Link>{!r.cls.open && <span className="ml-1 text-slate-400">(đã kết thúc)</span>}
                        {r.cls.schedule && <span className="block">{r.cls.schedule}</span>}<span className="block text-slate-500">{period(r.cls)}</span></>
                    ) : <span className="text-sm font-semibold italic text-slate-500">Chưa xếp lớp</span>}
                  </td>
                  <td className="text-center">{r.kind === "class"
                    ? <b className="text-base text-slate-800">{r.current}{r.max ? `/${r.max}` : ""}</b>
                    : <><b className="text-base text-slate-600">{r.current}</b><div className="text-[11px] text-slate-500">đang chờ</div></>}</td>
                  {sales.map((s) => { const m = r.bySale[s.id]; return <><td key={s.id + "a"} className="text-center">{m ? <Link className="font-semibold text-brand-700 hover:underline" href={`/tuyen-sinh/si-so/${r.code}?sale=${s.id}`}>{m.sl}</Link> : ""}</td><td key={s.id + "b"} className="text-right">{m ? n(m.dt) : ""}</td></>; })}
                  <td className="text-center font-bold">{sl || ""}</td><td className="text-right font-bold">{n(dt)}</td>
                  {manage && <td className="whitespace-nowrap">{r.kind === "waiting" && <PlaceCourseButton courseId={r.courseId} courseName={r.name} classes={placeClasses} entries={waitingAll} />}</td>}
                </tr>
              );
            })}
          </tbody>
          {rows.length > 0 && (
            <tfoot className="font-bold [&_td]:bg-amber-100">
              <tr><td className="xl-fix !bg-amber-100 text-rose-700">Tổng</td><td /><td />
                {sales.map((s) => <><td key={s.id + "a"} className="text-center">{totals[s.id].sl}</td><td key={s.id + "b"} className="text-right">{n(totals[s.id].dt) || 0}</td></>)}
                <td className="text-center">{sum("sl")}</td><td className="text-right">{n(sum("dt")) || 0}</td>{manage && <td />}</tr>
              <tr><td className="xl-fix !bg-amber-100">Đã thanh toán</td><td /><td />
                {sales.map((s) => <><td key={s.id + "a"} /><td key={s.id + "b"} className="text-right">{n(totals[s.id].paid) || 0}</td></>)}
                <td /><td className="text-right text-emerald-700">{n(sum("paid")) || 0}</td>{manage && <td />}</tr>
              <tr><td className="xl-fix !bg-amber-100 text-rose-700">Công nợ</td><td /><td />
                {sales.map((s) => <><td key={s.id + "a"} /><td key={s.id + "b"} className="text-right">{n(totals[s.id].dt - totals[s.id].paid) || 0}</td></>)}
                <td /><td className="text-right text-rose-700">{n(sum("dt") - sum("paid")) || 0}</td>{manage && <td />}</tr>
            </tfoot>
          )}
        </table>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-slate-600">
        <span className="font-semibold">Màu hàng (so với sĩ số tối đa của lớp):</span>
        {Object.values(FILL).map((x) => <span key={x.label} className="inline-flex items-center gap-1.5"><span className={`h-3 w-3 rounded ${x.dot}`} />{x.label}</span>)}
      </div>
      <p className="mt-2 text-xs text-slate-500">SL = số học viên sale chốt, DT = học phí đã chốt. Đang chờ = đã hẹn đăng ký nhưng chưa đóng tiền; khi đã đóng tiền thì admin xếp vào lớp. “Đã thanh toán” tính theo số đã thu ở màn Học phí của học viên đã vào lớp.</p>
    </>
  );
}
