import Link from "next/link";
import { PageHeader } from "@/components/layout/app-shell";
import { Tabs } from "@/components/accounting/ui";
import { ExportLink } from "@/components/accounting/export-link";
import { FilterForm } from "@/components/classes/filter-form";
import { guardPage } from "@/lib/auth/session";
import { BOARD_STATUS, loadBoard } from "@/lib/leads/board";
import { can } from "@/lib/auth/permissions";

export const metadata = { title: "Bảng sĩ số" };
export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ den?: string }> }) {
  const user = await guardPage("lead.view");
  const { den } = await searchParams;
  const until = den && /^\d{4}-\d{2}-\d{2}$/.test(den) ? den : undefined;
  const { rows, sales } = await loadBoard(until);
  const manage = can(user.role, "lead.manage");
  const total = (f: (r: (typeof rows)[number]) => number) => rows.reduce((s, r) => s + f(r), 0);
  return (
    <>
      <PageHeader title="Bảng sĩ số các lớp đang tuyển sinh" subtitle="Sĩ số hiện tại = đang chờ + đã xếp lớp, gộp mọi lớp đang mở của khóa; mỗi cột sale là số học viên sale đó đóng góp"
        actions={<ExportLink base="/tuyen-sinh/si-so" params={{ den: until }} />} />
      <Tabs items={[{ href: "/tuyen-sinh", label: "Danh sách", active: false }, { href: "/tuyen-sinh/lich-su", label: "Đợt nhập & chia data", active: false }, { href: "/tuyen-sinh/si-so", label: "Bảng sĩ số", active: true }]} />
      <FilterForm action="/tuyen-sinh/si-so" resetHref="/tuyen-sinh/si-so" active={!!until} className="card mb-4 flex flex-wrap items-end gap-3 p-3">
        <label className="block"><span className="mb-1 block text-xs font-semibold text-slate-500">Tính đến ngày chốt</span><input type="date" name="den" defaultValue={until} className="input" /></label>
      </FilterForm>
      <div className="xl-wrap">
        <table className="xl min-w-[900px]">
          <thead>
            <tr>
              <th rowSpan={2} className="xl-fix min-w-[150px]">Khóa học</th>
              <th colSpan={4} className="g1 text-center">Sĩ số</th>
              <th rowSpan={2} className="g3">Tình trạng</th>
              <th colSpan={Math.max(1, sales.length)} className="g2 text-center">Số học viên theo sale</th>
              {manage && <th rowSpan={2} />}
            </tr>
            <tr>
              <th className="g1 text-right">Tối đa</th><th className="g1 text-right">Đang chờ</th><th className="g1 text-right">Đã xếp lớp</th><th className="g1 text-right">Hiện tại</th>
              {sales.map((s) => <th key={s.id} className="g2 text-right">{s.name}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={8 + sales.length} className="py-8 text-center text-slate-500">Chưa có học viên chờ lớp.</td></tr>}
            {rows.map((r) => (
              <tr key={r.courseId}>
                <td className="xl-fix font-semibold" style={{ borderLeft: `4px solid ${r.color}` }}>
                  <Link className="text-brand-700 hover:underline" href={`/tuyen-sinh/si-so/${r.code}`}>{r.code}</Link><div className="text-[11px] font-normal text-slate-500">{r.name}</div>
                </td>
                <td className="text-right">{r.max || "—"}{r.min > 0 && <div className="text-[11px] text-slate-400">tối thiểu {r.min}</div>}</td>
                <td className="text-right">{r.waiting}</td><td className="text-right">{r.placed}</td><td className="text-right text-base font-extrabold">{r.current}</td>
                <td><span className={`badge ${BOARD_STATUS[r.status].cls}`}>{BOARD_STATUS[r.status].label}</span></td>
                {sales.map((s) => <td key={s.id} className="text-right">{r.bySale[s.id] ? <Link className="font-semibold text-brand-700 hover:underline" href={`/tuyen-sinh/si-so/${r.code}?sale=${s.id}`}>{r.bySale[s.id]}</Link> : <span className="text-slate-300">·</span>}</td>)}
                {manage && <td className="whitespace-nowrap">{r.waiting > 0 && <Link className="btn !px-2 !py-1 text-xs" href={`/tuyen-sinh/si-so/${r.code}`}>Xếp lớp</Link>}</td>}
              </tr>
            ))}
          </tbody>
          {rows.length > 0 && (
            <tfoot><tr className="bg-slate-100 font-bold">
              <td className="xl-fix">Tổng</td><td className="text-right">{total((r) => r.max)}</td><td className="text-right">{total((r) => r.waiting)}</td><td className="text-right">{total((r) => r.placed)}</td><td className="text-right">{total((r) => r.current)}</td><td />
              {sales.map((s) => <td key={s.id} className="text-right">{total((r) => r.bySale[s.id] ?? 0)}</td>)}{manage && <td />}
            </tr></tfoot>
          )}
        </table>
      </div>
    </>
  );
}
