import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/layout/app-shell";
import { ActionForm, Field, Grid } from "@/components/ui/modal";
import { db } from "@/lib/db";
import { guardPage } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { fmtDate, todayVN } from "@/lib/dates";
import { paidByEntry } from "@/lib/leads/board";
import { placeWaitlist } from "@/lib/actions/leads";
import { Pager, pageOf } from "@/components/ui/pager";

const SIZE = 30;

export const metadata = { title: "Học viên chờ lớp" };
export const dynamic = "force-dynamic";

const day = (d: Date | null | undefined) => (d ? fmtDate(d.toISOString().slice(0, 10)) : "—");

export default async function Page({ params, searchParams }: { params: Promise<{ course: string }>; searchParams: Promise<{ sale?: string; p?: string }> }) {
  const user = await guardPage("lead.view");
  const code = decodeURIComponent((await params).course);
  const sp = await searchParams;
  const { sale } = sp;
  const course = await db.course.findUnique({ where: { code } });
  if (!course) notFound();
  const manage = can(user.role, "lead.manage");
  const [entries, classes] = await Promise.all([
    db.waitlistEntry.findMany({
      where: { courseId: course.id, status: { in: ["WAITING", "PLACED"] }, ...(sale ? { saleId: sale } : {}) }, orderBy: [{ status: "asc" }, { addedAt: "asc" }],
      include: { lead: { select: { code: true, studentName: true, parentName: true, studentPhone: true, parentPhone: true } }, sale: { select: { fullName: true, shortName: true } }, class: { select: { code: true } } },
    }),
    manage ? db.class.findMany({ where: { courseId: course.id, status: "OPEN" }, orderBy: { startDate: "asc" }, select: { id: true, code: true, name: true, maxStudents: true, startDate: true, _count: { select: { enrollments: { where: { status: "ACTIVE" } } } } } }) : [],
  ]);
  const money = await paidByEntry(entries);
  const waiting = entries.filter((e) => e.status === "WAITING");
  // Đang chờ lên trước, đã xếp lớp sau; mỗi trang 30 dòng, tick chọn theo trang đang xem.
  const ordered = [...waiting, ...entries.filter((e) => e.status !== "WAITING")];
  const page = pageOf(sp.p);
  const shown = ordered.slice((page - 1) * SIZE, page * SIZE);
  const pager = <Pager path={`/tuyen-sinh/si-so/${encodeURIComponent(code)}`} sp={{ sale, p: sp.p }} page={page} total={ordered.length} size={SIZE} />;
  const sn = (s: { fullName: string; shortName: string | null }) => s.shortName ?? s.fullName;
  const row = (e: (typeof entries)[number], tick: boolean) => (
    <tr key={e.id}>
      {manage && <td className="text-center">{tick && <input type="checkbox" name="entryIds" value={e.id} />}</td>}
      <td className="font-semibold"><Link href={`/tuyen-sinh/${e.lead.code}`} className="text-brand-700 hover:underline">{e.lead.studentName}</Link></td>
      <td>{e.lead.parentName ?? "—"}</td><td>{(() => { const n = e.lead.studentPhone ?? e.lead.parentPhone; return n ? <a href={`tel:${n}`} className="font-medium text-brand-700 hover:underline">{n}</a> : "—"; })()}</td><td>{sn(e.sale)}</td><td>{day(e.addedAt)}</td><td>{e.preferredTime ?? "—"}</td><td className="text-right">{e.fee.toLocaleString("vi-VN")}</td><td className="text-right text-emerald-700">{money.get(e.id)!.paid ? money.get(e.id)!.paid.toLocaleString("vi-VN") : "—"}</td>
      <td>{e.status === "PLACED" ? <span className="font-semibold text-emerald-700">{e.class?.code} · {day(e.placedAt)}</span> : (money.get(e.id)!.paid >= e.fee ? <span className="badge bg-sky-50 text-sky-700">Đã đóng đủ · chờ xếp lớp</span> : money.get(e.id)!.paid ? <span className="badge bg-amber-50 text-amber-700">Đóng một phần</span> : <span className="badge bg-amber-50 text-amber-700">Chưa đóng tiền</span>)}</td>
    </tr>
  );
  const head = <tr>{manage && <th className="w-8" />}<th>Học viên</th><th>Phụ huynh</th><th>SĐT</th><th>Sale</th><th>Ngày chốt</th><th>Giờ mong muốn</th><th className="text-right">Học phí chốt</th><th className="text-right">Đã đóng</th><th>Tình trạng</th></tr>;
  return (
    <>
      <PageHeader title={`${course.code} · ${course.name}`} subtitle={`${waiting.length} đang chờ xếp lớp · ${entries.length - waiting.length} đã xếp lớp`} actions={<Link href="/tuyen-sinh/si-so" className="btn">‹ Bảng sĩ số</Link>} />
      {manage && waiting.length > 0 ? (
        <ActionForm action={placeWaitlist} submitLabel="Xếp vào lớp" keepOpen={false}>
          <div className="card space-y-3 p-4">
            <Grid cols={3}>
              <Field label="Lớp nhận học viên"><select name="classId" required defaultValue="" className="input"><option value="" disabled>— chọn lớp —</option>{classes.map((c) => <option key={c.id} value={c.id}>{c.code} · {c._count.enrollments}{c.maxStudents ? `/${c.maxStudents}` : ""} học viên</option>)}</select></Field>
              <Field label="Ngày vào học"><input type="date" name="joinDate" defaultValue={todayVN()} required className="input" /></Field>
              <div className="self-end pb-2 text-sm">{classes.length === 0 && <Link className="font-semibold text-brand-700 underline" href="/lop-hoc">Chưa có lớp mở: tạo lớp mới</Link>}</div>
            </Grid>
            <div className="xl-wrap"><table className="xl min-w-[760px]"><thead>{head}</thead><tbody>{shown.map((e) => row(e, e.status === "WAITING"))}</tbody></table></div>
            {pager}
            <p className="text-xs text-slate-500">Học viên đã đóng tiền thì tick rồi chọn lớp. Hệ thống tạo hồ sơ học viên (nếu chưa có) và ghi danh vào lớp. Thu học phí ở màn Học viên đã chốt hoặc trong hồ sơ từng học viên.</p>
          </div>
        </ActionForm>
      ) : (
        <div className="xl-wrap"><table className="xl min-w-[760px]"><thead>{head}</thead><tbody>
          {entries.length === 0 && <tr><td colSpan={9} className="py-8 text-center text-slate-500">Không có học viên.</td></tr>}
          {shown.map((e) => row(e, false))}</tbody></table></div>
      )}
      {!(manage && waiting.length > 0) && pager}
    </>
  );
}
