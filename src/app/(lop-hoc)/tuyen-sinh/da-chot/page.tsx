import { unaccentIds } from "@/lib/search";
import Link from "next/link";
import clsx from "clsx";
import type { Prisma } from "@prisma/client";
import { PageHeader } from "@/components/layout/app-shell";
import { FilterForm, FilterSelect } from "@/components/classes/filter-form";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth/session";
import { redirect } from "next/navigation";
import { fmtDate } from "@/lib/dates";
import { paidByEntry } from "@/lib/leads/board";
import { can } from "@/lib/auth/permissions";
import { EntryPay } from "@/components/tuyen-sinh/entry-pay";
import { loadEntryPays, loadPayAccounts } from "@/lib/leads/pay";
import { PlaceButton, loadPlaceClasses, loadWaiting } from "@/components/tuyen-sinh/place-button";
import { Pager, pageOf, PAGE_SIZE } from "@/components/ui/pager";

export const metadata = { title: "Học viên đã chốt" };
export const dynamic = "force-dynamic";

type Search = { q?: string; sale?: string; tt?: string; kh?: string; lop?: string; hv?: string; p?: string };
const n = (v: number) => v.toLocaleString("vi-VN");

export default async function Page({ searchParams }: { searchParams: Promise<Search> }) {
  // Kế toán không xem data tuyển sinh nhưng được vào đây để thu học phí (link từ Học viên / Lớp học).
  const user = await requireUser();
  if (!can(user.role, "lead.view") && !can(user.role, "tuition.collect")) redirect("/?loi=khong-co-quyen");
  const sp = await searchParams;
  const isSale = user.role === "SALE";
  const saleKey = sp.hv ? "" : sp.sale ?? (isSale ? user.id : "");
  const q = sp.q?.trim();
  const qIds = q ? await unaccentIds("Lead", q) : [];
  const where: Prisma.WaitlistEntryWhereInput = {
    status: sp.tt === "cho" ? "WAITING" : sp.tt === "lop" ? "PLACED" : { in: ["WAITING", "PLACED"] },
    ...(saleKey ? { saleId: saleKey } : {}),
    ...(sp.kh ? { course: { code: sp.kh } } : {}),
    ...(sp.lop ? { class: { code: sp.lop } } : {}),
    ...(sp.hv ? { AND: [{ lead: { student: { code: sp.hv } } }] } : {}),
    ...(q ? { lead: { OR: [{ studentName: { contains: q, mode: "insensitive" } }, { studentPhone: { contains: q } }, { parentPhone: { contains: q } }, { code: { contains: q, mode: "insensitive" } }, { id: { in: qIds } }] } } : {}),
  };
  const [entries, sales, courses, classes] = await Promise.all([
    db.waitlistEntry.findMany({ where, orderBy: { addedAt: "desc" }, include: { lead: { select: { code: true, studentName: true, studentId: true, student: { select: { code: true } } } }, course: { select: { code: true, name: true } }, class: { select: { code: true } }, sale: { select: { fullName: true, shortName: true } } } }),
    db.user.findMany({ where: { role: "SALE", active: true }, orderBy: { shortName: "asc" }, select: { id: true, fullName: true, shortName: true } }),
    db.course.findMany({ where: { active: true }, orderBy: [{ program: { order: "asc" } }, { order: "asc" }], select: { code: true, name: true } }),
    db.class.findMany({ where: { waitlist: { some: {} }, ...(sp.kh ? { course: { code: sp.kh } } : {}) }, orderBy: { code: "asc" }, select: { code: true } }),
  ]);
  const money = await paidByEntry(entries);
  const page = pageOf(sp.p);
  const shown = entries.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const canCollect = can(user.role, "tuition.collect");
  const canPlace = can(user.role, "lead.manage");
  const waitCourses = shown.filter((e) => e.status === "WAITING").map((e) => e.courseId);
  const [pays, accounts, placeClasses, waitingAll] = await Promise.all([loadEntryPays(shown), canCollect ? loadPayAccounts() : Promise.resolve([]), canPlace ? loadPlaceClasses(waitCourses) : Promise.resolve([]), canPlace ? loadWaiting(waitCourses) : Promise.resolve([])]);
  const dt = entries.reduce((s, e) => s + e.fee, 0), paid = entries.reduce((s, e) => s + money.get(e.id)!.paid, 0);
  const sn = (s: { fullName: string; shortName: string | null }) => s.shortName ?? s.fullName;
  const stat = (label: string, v: string, cls?: string) => <div className="card px-4 py-3"><div className="text-xs font-semibold text-slate-500">{label}</div><div className={clsx("text-xl font-extrabold", cls)}>{v}</div></div>;
  return (
    <>
      <PageHeader title="Học viên đã chốt khóa" subtitle={isSale && saleKey === user.id ? "Học viên của bạn: đã đóng tiền chưa, đã vào lớp nào" : "Học viên các sale đã chốt khóa, tình trạng đóng tiền và lớp"} />
      <FilterForm action="/tuyen-sinh/da-chot" resetHref={isSale ? "/tuyen-sinh/da-chot" : "/tuyen-sinh/da-chot"} active={!!(sp.hv || sp.q || sp.tt || sp.kh || sp.lop || (sp.sale && sp.sale !== (isSale ? user.id : "")))} className="card mb-4 grid grid-cols-2 gap-3 p-3 sm:grid-cols-3 lg:grid-cols-5">
        <label className="col-span-2 block sm:col-span-1"><span className="mb-1 block text-xs font-semibold text-slate-500">Tìm tên / SĐT / mã</span><input name="q" defaultValue={sp.q} className="input w-full" /></label>
        <FilterSelect label="Sale" name="sale" value={saleKey}><option value="">Tất cả</option>{sales.map((s) => <option key={s.id} value={s.id}>{sn(s)}</option>)}</FilterSelect>
        <FilterSelect label="Tình trạng" name="tt" value={sp.tt}><option value="">Tất cả</option><option value="cho">Chờ đóng tiền / chờ xếp lớp</option><option value="lop">Đã vào lớp</option></FilterSelect>
        <FilterSelect label="Khóa học" name="kh" value={sp.kh}><option value="">Tất cả</option>{courses.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}</FilterSelect>
        <FilterSelect label="Lớp học" name="lop" value={sp.lop}><option value="">Tất cả</option>{classes.map((c) => <option key={c.code} value={c.code}>{c.code}</option>)}</FilterSelect>
      </FilterForm>
      {sp.hv && <div className="mb-4 flex flex-wrap items-center gap-3 rounded-xl bg-brand-50 px-4 py-2.5 text-sm text-brand-800 ring-1 ring-brand-100">
        <span>Đang xem riêng học viên <b>{entries[0]?.lead.studentName ?? sp.hv}</b> ({sp.hv}) để thu học phí.</span>
        <Link href={`/hoc-sinh/${encodeURIComponent(sp.hv)}`} className="font-semibold underline">Hồ sơ học viên</Link>
        <Link href="/tuyen-sinh/da-chot" className="font-semibold underline">Xem tất cả</Link>
      </div>}
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stat("Số học viên", String(entries.length))}{stat("Học phí đã chốt", n(dt))}{stat("Đã đóng", n(paid), "text-emerald-700")}{stat("Còn nợ", n(dt - paid), dt - paid > 0 ? "text-rose-600" : "text-emerald-700")}
      </div>
      <div className="xl-wrap">
        <table className="xl min-w-[900px]">
          <thead><tr>
            <th className="xl-fix min-w-[170px]">Học viên</th><th>Sale</th><th>Khóa học</th><th>Ngày chốt</th>
            <th className="text-right">Học phí chốt</th><th className="text-right">Đã đóng</th><th className="text-right">Còn nợ</th><th>Tình trạng</th><th>Thu tiền</th>
          </tr></thead>
          <tbody>
            {entries.length === 0 && <tr><td colSpan={9} className="py-8 text-center text-slate-500">Chưa có học viên nào.</td></tr>}
            {shown.map((e) => {
              const m = money.get(e.id)!, debt = e.fee - m.paid;
              return (
                <tr key={e.id}>
                  <td className="xl-fix font-semibold"><Link href={`/tuyen-sinh/${e.lead.code}`} className="text-brand-700 hover:underline">{e.lead.studentName}</Link></td>
                  <td>{sn(e.sale)}</td><td>{e.course.name}</td><td className="whitespace-nowrap">{fmtDate(e.addedAt.toISOString().slice(0, 10))}</td>
                  <td className="text-right">{n(e.fee)}</td><td className="text-right text-emerald-700">{m.paid ? n(m.paid) : "—"}</td>
                  <td className={clsx("text-right font-semibold", debt > 0 ? "text-rose-600" : "text-emerald-700")}>{debt > 0 ? n(debt) : "0"}</td>
                  <td>{e.status === "WAITING"
                    ? debt <= 0 ? <span className="badge bg-sky-50 text-sky-700">Đã đóng đủ · chờ xếp lớp</span> : m.paid ? <span className="badge bg-amber-50 text-amber-700">Đóng một phần · chờ xếp lớp</span> : <span className="badge bg-amber-50 text-amber-700">Chưa đóng tiền</span>
                    : <span className="badge bg-emerald-50 text-emerald-700">Lớp {e.class?.code}{debt <= 0 ? " · đã đóng đủ" : m.paid ? " · đóng một phần" : " · chưa đóng"}</span>}</td>
                  <td><div className="flex items-center gap-2"><EntryPay e={pays.get(e.id)!} accounts={accounts} canCollect={canCollect} />{canPlace && e.status === "WAITING" && <PlaceButton small entryId={e.id} courseId={e.courseId} studentName={e.lead.studentName} courseName={e.course.name} classes={placeClasses} entries={waitingAll} />}</div></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <Pager path="/tuyen-sinh/da-chot" sp={sp} page={page} total={entries.length} unit="lượt chốt" />
    </>
  );
}
