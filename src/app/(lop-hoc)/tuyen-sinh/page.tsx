import { unaccentIds } from "@/lib/search";
import Link from "next/link";
import { FileSpreadsheet, Plus, Upload } from "lucide-react";
import type { Prisma } from "@prisma/client";
import { PageHeader } from "@/components/layout/app-shell";
import { FilterForm, FilterSelect } from "@/components/classes/filter-form";
import { ExportLink } from "@/components/accounting/export-link";
import { ModalButton } from "@/components/ui/modal";
import { LeadImportForm } from "@/components/tuyen-sinh/import-form";
import { StatusSelect } from "@/components/tuyen-sinh/status-select";
import { DragSelect } from "@/components/tuyen-sinh/drag-select";
import { AssignBar } from "@/components/tuyen-sinh/assign-bar";
import { OwnWaitingButton } from "@/components/tuyen-sinh/own-waiting";
import { OwnImportButton } from "@/components/tuyen-sinh/own-import";
import { db } from "@/lib/db";
import { guardPage } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { fmtDate } from "@/lib/dates";
import { LEAD_STATUS, STATUS_LABEL, type LeadStatusKey } from "@/lib/leads/constants";

export const metadata = { title: "Data đăng ký" };
export const dynamic = "force-dynamic";

type Search = { q?: string; sale?: string; tt?: string; dot?: string; p?: string; pv?: string };
const PAGE = 100;

export default async function Page({ searchParams }: { searchParams: Promise<Search> }) {
  const user = await guardPage("lead.view");
  const sp = await searchParams;
  const manage = can(user.role, "lead.manage");
  const isSale = user.role === "SALE";
  // Sale mặc định xem hồ sơ của mình; chọn "Tất cả" để xem chung (nội bộ, ai cũng xem được).
  const saleKey = sp.sale ?? (isSale ? user.id : "");
  const q = sp.q?.trim();
  const qIds = q ? await unaccentIds("Lead", q) : [];
  const where: Prisma.LeadWhereInput = {
    ...(saleKey === "chua" ? { assignedToId: null } : saleKey ? { assignedToId: saleKey } : {}),
    ...(sp.tt && (LEAD_STATUS as readonly string[]).includes(sp.tt) ? { status: sp.tt as LeadStatusKey } : {}),
    ...(sp.dot ? { batchId: sp.dot } : {}),
    ...(q ? { OR: [{ studentName: { contains: q, mode: "insensitive" } }, { parentName: { contains: q, mode: "insensitive" } }, { studentPhone: { contains: q } }, { parentPhone: { contains: q } }, { code: { contains: q, mode: "insensitive" } }, { id: { in: qIds } }] } : {}),
  };
  const page = Math.max(1, Number(sp.p) || 1);
  const [sales, batches, total, leads, courses, counts] = await Promise.all([
    db.user.findMany({ where: { role: "SALE", active: true }, orderBy: { shortName: "asc" }, select: { id: true, fullName: true, shortName: true } }),
    db.leadImportBatch.findMany({ orderBy: { importedAt: "desc" }, take: 30, select: { id: true, source: true, importedAt: true } }),
    db.lead.count({ where }),
    db.lead.findMany({
      where, orderBy: [{ batch: { importedAt: "desc" } }, { seq: "asc" }], skip: (page - 1) * PAGE, take: PAGE,
      include: { assignedTo: { select: { id: true, fullName: true, shortName: true } }, batch: { select: { source: true } }, waitlist: { where: { status: { not: "CANCELLED" } }, include: { course: { select: { code: true } }, class: { select: { code: true } } } } },
    }),
    manage || isSale ? db.course.findMany({ where: { active: true }, orderBy: [{ program: { order: "asc" } }, { order: "asc" }], select: { id: true, code: true, name: true, listedPrice: true } }) : [],
    db.lead.groupBy({ by: ["status"], where: { ...(saleKey === "chua" ? { assignedToId: null } : saleKey ? { assignedToId: saleKey } : {}) }, _count: true }),
  ]);
  const saleName = (s: { fullName: string; shortName: string | null } | null) => (s ? s.shortName ?? s.fullName : null);
  const params = (o: Record<string, string | undefined>) => { const u = new URLSearchParams(); for (const [k, v] of Object.entries({ ...sp, ...o })) if (v) u.set(k, v); return `/tuyen-sinh?${u}`; };
  const pages = Math.max(1, Math.ceil(total / PAGE));
  const cnt = Object.fromEntries(counts.map((c) => [c.status, c._count])) as Record<string, number>;
  const mine = (id: string | null) => manage || (isSale && id === user.id);

  return (
    <>
      <PageHeader title="Data đăng ký" subtitle={`${total.toLocaleString("vi-VN")} hồ sơ${saleKey && saleKey !== "chua" && saleKey === user.id ? " của bạn" : ""} · mọi sale và admin đều xem được toàn bộ data`}
        actions={<>
          {manage && <ModalButton label="Nhập Excel" icon={<Upload size={16} />} title="Nhập data đăng ký từ Excel" size="lg" variant="primary"><LeadImportForm /></ModalButton>}
          {(manage || isSale) && <OwnWaitingButton courses={courses} sales={manage ? sales.map((s) => ({ id: s.id, name: saleName(s) ?? "" })) : undefined} />}
          {(manage || isSale) && <OwnImportButton sales={manage ? sales.map((s) => ({ id: s.id, name: saleName(s) ?? "" })) : undefined} />}
          {manage && <ExportLink base="/tuyen-sinh" params={{ sale: sp.sale, tt: sp.tt, dot: sp.dot, q: sp.q }} />}
        </>} />
      <FilterForm action="/tuyen-sinh" resetHref={isSale ? "/tuyen-sinh?sale=" : "/tuyen-sinh"} active={!!(sp.q || sp.tt || sp.dot || sp.sale)} className="card mb-4 grid grid-cols-2 gap-3 p-3 sm:grid-cols-3 lg:grid-cols-5">
        <label className="col-span-2 block sm:col-span-1"><span className="mb-1 block text-xs font-semibold text-slate-500">Tìm tên / SĐT / mã</span><input name="q" defaultValue={sp.q} className="input w-full" /></label>
        <FilterSelect label="Sale phụ trách" name="sale" value={sp.sale ?? (isSale ? user.id : "")}>
          <option value="">Tất cả</option><option value="chua">Chưa phân công</option>
          {sales.map((s) => <option key={s.id} value={s.id}>{saleName(s)}</option>)}
        </FilterSelect>
        <FilterSelect label="Trạng thái" name="tt" value={sp.tt}>
          <option value="">Tất cả</option>{LEAD_STATUS.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]} ({cnt[s] ?? 0})</option>)}
        </FilterSelect>
        <FilterSelect label="Đợt nhập" name="dot" value={sp.dot}>
          <option value="">Tất cả</option>{batches.map((b) => <option key={b.id} value={b.id}>{b.source} · {fmtDate(b.importedAt.toISOString().slice(0, 10))}</option>)}
        </FilterSelect>
      </FilterForm>
      {manage && <div className="card mb-3 p-3"><AssignBar sales={sales.map((s) => ({ id: s.id, name: saleName(s) ?? "" }))} /></div>}

      <DragSelect><div className="xl-wrap">
        <table className="xl min-w-[1500px]">
          <thead>
            <tr>
              {manage && <th rowSpan={2} className="w-8 text-center">✓</th>}
              <th rowSpan={2} className="xl-fix w-12 text-center">STT</th>
              <th rowSpan={2} className="xl-fix min-w-[170px]" style={{ left: manage ? 32 : 0 }}>Họ tên học sinh</th>
              <th colSpan={4} className="g1 text-center">Thông tin đăng ký</th>
              <th colSpan={3} className="g2 text-center">Chăm sóc</th>
              <th colSpan={3} className="g3 text-center">Kết quả</th>
              <th colSpan={2} className="g4 text-center">Nguồn data</th>
            </tr>
            <tr>
              <th className="g1">Ngày ĐK</th><th className="g1">SĐT HS</th><th className="g1">Phụ huynh · SĐT</th><th className="g1">Khóa quan tâm</th>
              <th className="g2">Sale</th><th className="g2 min-w-[140px]">Trạng thái</th><th className="g2">Việc tiếp theo</th>
              <th className="g3">Khóa chốt / chờ lớp</th><th className="g3">Lớp đã vào</th><th className="g3">Mã</th>
              <th className="g4">Nguồn</th><th className="g4">Đợt nhập</th>
            </tr>
          </thead>
          <tbody>
            {leads.length === 0 && <tr><td colSpan={16} className="py-8 text-center text-slate-500">Không có hồ sơ nào khớp bộ lọc.</td></tr>}
            {leads.map((l) => {
              const placed = l.waitlist.filter((w) => w.status === "PLACED");
              const waiting = l.waitlist.filter((w) => w.status === "WAITING");
              return (
                <tr key={l.id}>
                  {manage && <td className="text-center"><input type="checkbox" form="assign-form" name="leadIds" value={l.id} /></td>}
                  <td className={`xl-fix text-center text-slate-500${manage ? " sel" : ""}`}>{l.seq || "—"}</td>
                  <td className="xl-fix font-semibold" style={{ left: manage ? 32 : 0 }}><Link href={`/tuyen-sinh/${l.code}`} className="text-brand-700 hover:underline">{l.studentName}</Link></td>
                  <td className="whitespace-nowrap">{fmtDate(l.receivedAt.toISOString().slice(0, 10))}</td>
                  <td className="whitespace-nowrap">{l.studentPhone ? <a href={`tel:${l.studentPhone}`} className="font-medium text-brand-700 hover:underline">{l.studentPhone}</a> : "—"}</td>
                  <td>{l.parentName ?? "—"}{l.parentPhone && <a href={`tel:${l.parentPhone}`} className="block text-[11px] font-medium text-brand-700 hover:underline">{l.parentPhone}</a>}</td>
                  <td>{l.interestText ?? "—"}</td>
                  <td className="whitespace-nowrap font-medium">{saleName(l.assignedTo) ?? <span className="text-slate-400">Chưa giao</span>}</td>
                  <td><StatusSelect leadId={l.id} value={l.status} disabled={!mine(l.assignedToId)} /></td>
                  <td className="max-w-[200px]">{l.nextAction ?? "—"}{l.nextActionDate && <div className="text-[11px] text-slate-500">{fmtDate(l.nextActionDate.toISOString().slice(0, 10))}</div>}</td>
                  <td>{[...waiting.map((w) => `${w.course.code} (chờ)`), ...placed.map((w) => w.course.code)].join(", ") || "—"}</td>
                  <td className="font-semibold text-emerald-700">{placed.map((w) => w.class?.code).filter(Boolean).join(", ") || "—"}</td>
                  <td className="whitespace-nowrap text-slate-500">{l.code}</td>
                  <td>{l.source}</td>
                  <td className="max-w-[180px] truncate text-slate-500" title={l.batch?.source}>{l.batch?.source ?? "—"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div></DragSelect>
      {pages > 1 && (
        <div className="mt-3 flex items-center justify-center gap-2 text-sm print:hidden">
          {page > 1 && <Link className="btn !py-1" href={params({ p: String(page - 1) })}>‹ Trước</Link>}
          <span>Trang {page}/{pages}</span>
          {page < pages && <Link className="btn !py-1" href={params({ p: String(page + 1) })}>Sau ›</Link>}
        </div>
      )}
    </>
  );
}
