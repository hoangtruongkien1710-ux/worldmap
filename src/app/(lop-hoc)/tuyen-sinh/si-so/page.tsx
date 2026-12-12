import Link from "next/link";
import { PageHeader } from "@/components/layout/app-shell";
import { ExportLink } from "@/components/accounting/export-link";
import { FilterForm } from "@/components/classes/filter-form";
import { guardPage } from "@/lib/auth/session";
import { loadBoard, type BoardRow } from "@/lib/leads/board";
import { quickRanges, readRange } from "@/lib/leads/range";
import { fmtDate, todayVN } from "@/lib/dates";
import { PlaceCourseButton, loadPlaceClasses, loadWaiting } from "@/components/tuyen-sinh/place-button";

/** Màu cả hàng theo sĩ số so với sĩ số tối thiểu / tối đa: thiếu, đủ, thừa. */
const FILL: Record<"thieu" | "du" | "thua", { label: string; row: string; dot: string }> = {
  thieu: { label: "Lớp thiếu (chưa đủ sĩ số tối thiểu)", row: "[&>td]:!bg-amber-50", dot: "bg-amber-300" },
  du: { label: "Lớp đủ", row: "[&>td]:!bg-emerald-50", dot: "bg-emerald-300" },
  thua: { label: "Lớp thừa (vượt sĩ số tối đa)", row: "[&>td]:!bg-rose-50", dot: "bg-rose-300" },
};
const fill = (s: BoardRow["status"]) => (s === "over" ? "thua" : s === "need" ? "thieu" : "du");

import { can } from "@/lib/auth/permissions";

export const metadata = { title: "Bảng sĩ số" };
export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ tu?: string; den?: string }> }) {
  const user = await guardPage("lead.view");
  const sp = await searchParams;
  const { from, to: until } = readRange(sp.tu, sp.den);
  const { rows, sales, totals } = await loadBoard(from, until);
  const quick = quickRanges(todayVN());
  const rangeLabel = from && until ? `chốt từ ${fmtDate(from)} đến ${fmtDate(until)}` : from ? `chốt từ ${fmtDate(from)}` : until ? `chốt đến ${fmtDate(until)}` : "";
  const manage = can(user.role, "lead.manage");
  const ids = rows.map((r) => r.courseId);
  const [placeClasses, waitingAll] = manage ? await Promise.all([loadPlaceClasses(ids), loadWaiting(ids)]) : [[], []];
  const n = (v: number) => (v ? v.toLocaleString("vi-VN") : "");
  const sum = (k: "sl" | "dt" | "paid") => sales.reduce((s, x) => s + totals[x.id][k], 0);
  // Cột "Xếp lớp" đứng đầu và cố định khi cuộn ngang; cột Khóa học cố định ngay sau nó.
  const PW = 120;
  const fix2 = manage ? { left: PW } : undefined;
  const lead = manage ? <td className="xl-fix !bg-amber-100" style={{ width: PW, minWidth: PW, maxWidth: PW }} /> : null;
  return (
    <>
      <PageHeader title="Bảng sĩ số các lớp đang tuyển sinh" subtitle="Sĩ số hiện tại = đang chờ + đã xếp lớp, gộp mọi lớp đang mở của khóa; mỗi cột sale là số học viên sale đó đóng góp"
        actions={<ExportLink base="/tuyen-sinh/si-so" params={{ tu: from, den: until }} />} />
      <FilterForm action="/tuyen-sinh/si-so" resetHref="/tuyen-sinh/si-so" active={!!(from || until)} className="card mb-4 flex flex-wrap items-end gap-3 p-3">
        <label className="block"><span className="mb-1 block text-xs font-semibold text-slate-500">Ngày chốt từ</span><input type="date" name="tu" defaultValue={from} className="input" /></label>
        <label className="block"><span className="mb-1 block text-xs font-semibold text-slate-500">đến</span><input type="date" name="den" defaultValue={until} className="input" /></label>
        <div className="flex flex-wrap gap-1.5">
          {quick.map((q) => {
            const on = from === q.from && until === q.to;
            return <Link key={q.key} href={`/tuyen-sinh/si-so?tu=${q.from}&den=${q.to}`} className={on ? "btn btn-primary !px-2.5 !py-1 text-xs" : "btn !px-2.5 !py-1 text-xs"}>{q.label}</Link>;
          })}
        </div>
        {rangeLabel && <span className="text-xs text-slate-500">Đang xem học viên {rangeLabel}. Sĩ số lớp (x/y HV) luôn là sĩ số hiện tại.</span>}
      </FilterForm>
      <div className="xl-wrap">
        <table className="xl min-w-[900px]">
          <thead>
            <tr>
              {manage && <th rowSpan={2} className="xl-fix text-center" style={{ width: PW, minWidth: PW, maxWidth: PW }}>Xếp lớp</th>}
              <th rowSpan={2} className="xl-fix min-w-[150px]" style={fix2}>Khóa học</th>
              <th rowSpan={2} className="g1 min-w-[110px] text-center">Sĩ số hiện tại</th>
              {sales.map((s) => <th key={s.id} colSpan={2} className="g2 text-center">{s.name}</th>)}
              <th colSpan={2} className="g4 text-center">Tổng</th>
            </tr>
            <tr>
              {sales.map((s) => <><th key={s.id + "a"} className="g2 text-center">SL</th><th key={s.id + "b"} className="g2 text-right">DT</th></>)}
              <th className="g4 text-center">SL</th><th className="g4 text-right">DT</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={7 + sales.length * 2} className="py-8 text-center text-slate-500">Chưa có học viên chốt khóa.</td></tr>}
            {rows.map((r) => {
              const sl = Object.values(r.bySale).reduce((s, m) => s + m.sl, 0), dt = Object.values(r.bySale).reduce((s, m) => s + m.dt, 0);
              return (
                <tr key={r.courseId} className={FILL[fill(r.status)].row}>
                  {manage && <td className="xl-fix whitespace-nowrap text-center" style={{ width: PW, minWidth: PW, maxWidth: PW }}>{r.waiting > 0 && <PlaceCourseButton courseId={r.courseId} courseName={r.name} classes={placeClasses} entries={waitingAll} />}</td>}
                  <td className="xl-fix font-semibold" style={{ ...fix2, borderLeft: `4px solid ${r.color}` }}>
                    <Link className="text-brand-700 hover:underline" href={`/tuyen-sinh/si-so/${r.code}`}>{r.name}</Link>
                    {r.classes.length > 0 ? (
                      <ul className="mt-1 space-y-0.5 text-[11px] font-normal text-slate-600">
                        {r.classes.map((k) => (
                          <li key={k.id}><Link href={`/lop-hoc/${encodeURIComponent(k.code)}`} className="font-semibold text-slate-700 hover:underline">{k.code}</Link> · {k.enrolled}{k.max ? `/${k.max}` : ""} HV</li>
                        ))}
                      </ul>
                    ) : <div className="mt-1 text-[11px] font-normal text-slate-400">Chưa có lớp đang mở</div>}
                  </td>
                  <td className="text-center"><b className="text-base text-slate-800">{r.current}{r.max ? `/${r.max}` : ""}</b><div className="whitespace-nowrap text-[11px] text-slate-500">{r.waiting} chờ · {r.placed} vào lớp</div></td>
                  {sales.map((s) => { const m = r.bySale[s.id]; return <><td key={s.id + "a"} className="text-center">{m ? <Link className="font-semibold text-brand-700 hover:underline" href={`/tuyen-sinh/si-so/${r.code}?sale=${s.id}`}>{m.sl}</Link> : ""}</td><td key={s.id + "b"} className="text-right">{m ? n(m.dt) : ""}</td></>; })}
                  <td className="text-center font-bold">{sl || ""}</td><td className="text-right font-bold">{n(dt)}</td>
                </tr>
              );
            })}
          </tbody>
          {rows.length > 0 && (
            <tfoot className="font-bold [&_td]:bg-amber-100">
              <tr>{lead}<td className="xl-fix !bg-amber-100 text-rose-700" style={fix2}>Tổng</td><td />
                {sales.map((s) => <><td key={s.id + "a"} className="text-center">{totals[s.id].sl}</td><td key={s.id + "b"} className="text-right">{n(totals[s.id].dt) || 0}</td></>)}
                <td className="text-center">{sum("sl")}</td><td className="text-right">{n(sum("dt")) || 0}</td></tr>
              <tr>{lead}<td className="xl-fix !bg-amber-100" style={fix2}>Đã thanh toán</td><td />
                {sales.map((s) => <><td key={s.id + "a"} /><td key={s.id + "b"} className="text-right">{n(totals[s.id].paid) || 0}</td></>)}
                <td /><td className="text-right text-emerald-700">{n(sum("paid")) || 0}</td></tr>
              <tr>{lead}<td className="xl-fix !bg-amber-100 text-rose-700" style={fix2}>Công nợ</td><td />
                {sales.map((s) => <><td key={s.id + "a"} /><td key={s.id + "b"} className="text-right">{n(totals[s.id].dt - totals[s.id].paid) || 0}</td></>)}
                <td /><td className="text-right text-rose-700">{n(sum("dt") - sum("paid")) || 0}</td></tr>
            </tfoot>
          )}
        </table>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-slate-600">
        <span className="font-semibold">Màu hàng:</span>
        {Object.values(FILL).map((x) => <span key={x.label} className="inline-flex items-center gap-1.5"><span className={`h-3 w-3 rounded ${x.dot}`} />{x.label}</span>)}
      </div>
      <p className="mt-2 text-xs text-slate-500">SL = số học viên sale chốt, DT = học phí đã chốt. Đang chờ = đã hẹn đăng ký nhưng chưa đóng tiền; khi đã đóng tiền thì admin xếp vào lớp. “Đã thanh toán” tính theo số đã thu ở màn Học phí của học viên đã vào lớp.</p>
    </>
  );
}
