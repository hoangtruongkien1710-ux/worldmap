import Link from "next/link";
import { PageHeader } from "@/components/layout/app-shell";
import { db } from "@/lib/db";
import { guardPage } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { Pager, pageOf } from "@/components/ui/pager";
import { Upload } from "lucide-react";
import { ModalButton } from "@/components/ui/modal";
import { LeadImportForm } from "@/components/tuyen-sinh/import-form";

const SIZE = 20;

export const metadata = { title: "Đợt nhập data" };
export const dynamic = "force-dynamic";

const dt = (d: Date) => new Intl.DateTimeFormat("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", dateStyle: "short", timeStyle: "short" }).format(d);

export default async function Page({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  const user = await guardPage("lead.view");
  const sp = await searchParams;
  const page = pageOf(sp.p);
  const manage = can(user.role, "lead.manage");
  const [total, batches, grouped] = await Promise.all([
    db.leadImportBatch.count(),
    db.leadImportBatch.findMany({ orderBy: { importedAt: "desc" }, skip: (page - 1) * SIZE, take: SIZE, include: { importedBy: { select: { fullName: true } } } }),
    db.lead.groupBy({ by: ["batchId", "assignedToId"], where: { batchId: { not: null } }, _count: true }),
  ]);
  const sales = await db.user.findMany({ where: { role: "SALE" }, select: { id: true, shortName: true, fullName: true } });
  const name = new Map(sales.map((s) => [s.id, s.shortName ?? s.fullName]));
  return (
    <>
      <PageHeader title="Đợt nhập data" subtitle="Mỗi đợt ghi rõ nguồn data, thời gian nhập và tài khoản nhập"
        actions={manage ? <ModalButton label="Nhập Excel" icon={<Upload size={16} />} title="Nhập data đăng ký từ Excel" size="lg" variant="primary"><LeadImportForm /></ModalButton> : undefined} />
      <div className="xl-wrap">
        <table className="xl min-w-[900px]">
          <thead><tr><th>Nguồn data</th><th>Thời gian nhập</th><th>Tài khoản nhập</th><th>File</th><th className="text-right">Hồ sơ</th><th className="text-right">Bỏ qua trùng</th><th>Đã chia</th><th /></tr></thead>
          <tbody>
            {batches.length === 0 && <tr><td colSpan={8} className="py-8 text-center text-slate-500">Chưa có đợt nhập nào.</td></tr>}
            {batches.map((b) => {
              const g = grouped.filter((x) => x.batchId === b.id);
              const unassigned = g.filter((x) => !x.assignedToId).reduce((s, x) => s + x._count, 0);
              return (
                <tr key={b.id}>
                  <td className="font-semibold">{b.source}{b.note && <div className="text-[11px] font-normal text-slate-500">{b.note}</div>}</td>
                  <td className="whitespace-nowrap">{dt(b.importedAt)}</td><td>{b.importedBy.fullName}</td><td className="text-slate-500">{b.fileName}</td>
                  <td className="text-right">{b.rowCount}</td><td className="text-right text-slate-500">{b.skippedDup}</td>
                  <td>{g.filter((x) => x.assignedToId).map((x) => <span key={x.assignedToId} className="badge mr-1 bg-sky-50 text-sky-700">{name.get(x.assignedToId!)} {x._count}</span>)}{unassigned > 0 && <span className="badge bg-amber-50 text-amber-700">Chưa giao {unassigned}</span>}</td>
                  <td className="whitespace-nowrap"><Link className="font-semibold text-brand-700 hover:underline" href={manage ? `/tuyen-sinh/lich-su/${b.id}` : `/tuyen-sinh?dot=${b.id}`}>{manage ? "Chia data" : "Xem"}</Link>{manage && <> · <Link className="text-slate-600 hover:underline" href={`/tuyen-sinh?dot=${b.id}`}>Xem</Link></>}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <Pager path="/tuyen-sinh/lich-su" sp={sp} page={page} total={total} size={SIZE} unit="đợt nhập" />
    </>
  );
}
