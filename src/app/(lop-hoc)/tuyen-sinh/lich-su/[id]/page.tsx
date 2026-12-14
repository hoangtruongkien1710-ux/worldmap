import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/layout/app-shell";
import { SplitForm } from "@/components/tuyen-sinh/split-form";
import { db } from "@/lib/db";
import { guardPage } from "@/lib/auth/session";

export const metadata = { title: "Chia data" };
export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await guardPage("lead.manage");
  const { id } = await params;
  const b = await db.leadImportBatch.findUnique({ where: { id } });
  if (!b) notFound();
  const [max, sales, grouped, ranges, allSeq] = await Promise.all([
    db.lead.aggregate({ where: { batchId: id }, _max: { seq: true } }),
    db.user.findMany({ where: { role: "SALE", active: true }, orderBy: { shortName: "asc" }, select: { id: true, fullName: true, shortName: true } }),
    db.lead.groupBy({ by: ["assignedToId"], where: { batchId: id }, _count: true, _min: { seq: true }, _max: { seq: true } }),
    db.lead.findMany({ where: { batchId: id, assignedToId: { not: null } }, orderBy: { seq: "asc" }, select: { seq: true, assignedToId: true } }),
    db.lead.findMany({ where: { batchId: id }, select: { seq: true } }),
  ]);
  const name = new Map(sales.map((s) => [s.id, s.shortName ?? s.fullName]));
  // Gộp các STT liền nhau của cùng một sale thành dải để hiển thị.
  const runs: { from: number; to: number; sale: string }[] = [];
  for (const r of ranges) { const l = runs[runs.length - 1]; if (l && l.sale === r.assignedToId && r.seq === l.to + 1) l.to = r.seq; else runs.push({ from: r.seq, to: r.seq, sale: r.assignedToId! }); }
  const unassigned = grouped.find((g) => !g.assignedToId)?._count ?? 0;
  return (
    <>
      <PageHeader title={`Chia data: ${b.source}`} subtitle={`${b.rowCount} hồ sơ, STT 1–${max._max.seq ?? 0}. Chia theo dải số thứ tự, mỗi sale một dải.`} actions={<Link href="/tuyen-sinh/lich-su" className="btn">‹ Các đợt nhập</Link>} />
      <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
        <div className="card p-4"><SplitForm batchId={id} maxSeq={max._max.seq ?? 0} seqs={allSeq.map((x) => x.seq)} sales={sales.map((s) => ({ id: s.id, name: s.shortName ?? s.fullName }))} /></div>
        <div className="card p-4 text-sm">
          <h3 className="mb-2 font-bold">Đang chia như sau</h3>
          {runs.length === 0 && <p className="text-slate-500">Chưa chia dải nào.</p>}
          <ul className="space-y-1">{runs.map((r, i) => <li key={i}>STT {r.from}–{r.to} → <b>{name.get(r.sale)}</b> ({r.to - r.from + 1})</li>)}</ul>
          {unassigned > 0 && <p className="mt-3 rounded-lg bg-amber-50 px-2 py-1 font-semibold text-amber-800">Còn {unassigned} hồ sơ chưa giao.</p>}
        </div>
      </div>
    </>
  );
}
