import Link from "next/link";
import { notFound } from "next/navigation";
import clsx from "clsx";
import { BookOpen, Cake, CalendarClock, CalendarDays, Database, GraduationCap, MapPin, MessageCircle, MessageSquarePlus, Pencil, Phone, School, StickyNote, UserCog, UserRound, Users, X } from "lucide-react";
import { PageHeader } from "@/components/layout/app-shell";
import { ActionForm, Field, Grid, ModalButton } from "@/components/ui/modal";
import { LeadFields, CourseFields } from "@/components/tuyen-sinh/lead-fields";
import { db } from "@/lib/db";
import { guardPage } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { fmtDate, todayVN } from "@/lib/dates";
import { EntryPay } from "@/components/tuyen-sinh/entry-pay";
import { loadEntryPays, loadPayAccounts } from "@/lib/leads/pay";
import { PlaceButton, loadPlaceClasses, loadWaiting } from "@/components/tuyen-sinh/place-button";
import { CHANNELS, LEAD_STATUS, STATUS_CLS, STATUS_LABEL } from "@/lib/leads/constants";
import { cancelWaitlist, closeCourse, logContact, reassignLead, updateLead } from "@/lib/actions/leads";

export const metadata = { title: "Hồ sơ tư vấn" };
export const dynamic = "force-dynamic";

const dt = (d: Date) => new Intl.DateTimeFormat("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", dateStyle: "short", timeStyle: "short" }).format(d);
const day = (d: Date | null | undefined) => (d ? fmtDate(d.toISOString().slice(0, 10)) : "—");

export default async function Page({ params }: { params: Promise<{ code: string }> }) {
  const user = await guardPage("lead.view");
  const { code } = await params;
  const l = await db.lead.findUnique({
    where: { code },
    include: {
      assignedTo: true, createdBy: { select: { fullName: true } }, student: { select: { id: true, code: true, fullName: true } },
      batch: { include: { importedBy: { select: { fullName: true } } } },
      contacts: { orderBy: { at: "desc" }, include: { user: { select: { fullName: true, shortName: true } } } },
      waitlist: { orderBy: { addedAt: "desc" }, include: { course: true, class: { select: { code: true, name: true } }, sale: { select: { fullName: true, shortName: true } } } },
    },
  });
  if (!l) notFound();
  const manage = can(user.role, "lead.manage");
  const own = manage || l.assignedToId === user.id;
  const work = can(user.role, "lead.work") && own;
  const [sales, courses] = await Promise.all([
    manage ? db.user.findMany({ where: { role: "SALE", active: true }, orderBy: { shortName: "asc" }, select: { id: true, fullName: true, shortName: true } }) : [],
    work ? db.course.findMany({ where: { active: true }, orderBy: [{ program: { order: "asc" } }, { order: "asc" }], select: { id: true, code: true, name: true, listedPrice: true } }) : [],
  ]);
  const sn = (s: { fullName: string; shortName: string | null } | null) => (s ? s.shortName ?? s.fullName : "Chưa giao");
  const canCollect = can(user.role, "tuition.collect");
  const pays = await loadEntryPays(l.waitlist.map((w) => ({ id: w.id, fee: w.fee, course: w.course, lead: l })));
  const accounts = canCollect ? await loadPayAccounts() : [];
  const hasActive = l.waitlist.some((w) => w.status !== "CANCELLED");
  const waitCourses = l.waitlist.filter((w) => w.status === "WAITING").map((w) => w.courseId);
  const [placeClasses, waitingAll] = manage ? await Promise.all([loadPlaceClasses(waitCourses), loadWaiting(waitCourses)]) : [[], []];

  return (
    <>
      <PageHeader title={l.studentName} subtitle={`${l.code} · Sale phụ trách: ${sn(l.assignedTo)}${own ? "" : " · bạn chỉ xem được hồ sơ này"}`}
        actions={<>
          <Link href="/tuyen-sinh" className="btn">‹ Danh sách</Link>
          {work && <ModalButton label="Ghi trao đổi" icon={<MessageSquarePlus size={16} />} title="Ghi lần trao đổi với phụ huynh / học sinh" variant="primary">
            <ActionForm action={logContact.bind(null, l.id)} submitLabel="Lưu trao đổi">
              <Grid>
                <Field label="Kênh"><select name="channel" className="input">{CHANNELS.map((c) => <option key={c}>{c}</option>)}</select></Field>
                <Field label="Trạng thái sau trao đổi"><select name="status" defaultValue={l.status} className="input">{LEAD_STATUS.filter((s) => s !== "REGISTERED" || l.status === "REGISTERED").map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}</select></Field>
              </Grid>
              <Field label="Nội dung trao đổi"><textarea name="content" required rows={3} maxLength={500} className="input" /></Field>
              <Field label="Kết quả"><input name="result" className="input" /></Field>
              <Grid>
                <Field label="Việc cần làm tiếp"><input name="nextAction" defaultValue={l.nextAction ?? ""} className="input" /></Field>
                <Field label="Hẹn ngày"><input type="date" name="nextActionDate" min={todayVN()} defaultValue={l.nextActionDate?.toISOString().slice(0, 10) ?? ""} className="input" /></Field>
              </Grid>
            </ActionForm>
          </ModalButton>}
          {work && l.status !== "REGISTERED" && <ModalButton label="Chốt khóa" icon={<GraduationCap size={16} />} title="Chốt khóa học, đưa vào danh sách chờ lớp">
            <ActionForm action={closeCourse.bind(null, l.id)} submitLabel="Đưa vào danh sách chờ"><CourseFields courses={courses} /></ActionForm>
          </ModalButton>}
          {work && l.status === "REGISTERED" && <ModalButton label="Chốt thêm khóa" icon={<GraduationCap size={16} />} title="Chốt thêm một khóa học">
            <ActionForm action={closeCourse.bind(null, l.id)} submitLabel="Đưa vào danh sách chờ"><CourseFields courses={courses} /></ActionForm>
          </ModalButton>}
          {work && <ModalButton label="Sửa thông tin" icon={<Pencil size={16} />} title="Sửa thông tin hồ sơ" size="lg">
            <ActionForm action={updateLead.bind(null, l.id)}><LeadFields withBirth v={{ ...l, birthDate: l.birthDate?.toISOString().slice(0, 10) }} /><Field label="Ghi chú"><input name="note" defaultValue={l.note ?? ""} className="input" /></Field></ActionForm>
          </ModalButton>}
          {manage && <ModalButton label="Đổi sale" icon={<UserCog size={16} />} title="Đổi sale phụ trách" size="sm">
            <ActionForm action={reassignLead.bind(null, l.id)}><Field label="Sale"><select name="saleId" defaultValue={l.assignedToId ?? ""} className="input"><option value="">Chưa giao</option>{sales.map((s) => <option key={s.id} value={s.id}>{sn(s)}</option>)}</select></Field></ActionForm>
          </ModalButton>}
        </>} />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <section className="card overflow-hidden">
            <div className="flex items-center gap-3 border-b border-slate-100 bg-gradient-to-r from-sky-50 to-white px-6 py-4">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-sky-500 text-white"><UserRound size={20} /></span>
              <h2 className="text-lg font-extrabold">Thông tin học sinh &amp; phụ huynh</h2>
              <span className={clsx("badge ml-auto !px-3 !py-1", STATUS_CLS[l.status])}>{STATUS_LABEL[l.status]}</span>
            </div>
            <div className="space-y-7 px-6 py-6">
              {([
                ["Học sinh", "text-sky-700", [
                  [<CalendarDays key="a" size={16} />, "Ngày đăng ký", day(l.receivedAt)], [<Cake key="b" size={16} />, "Ngày sinh · giới tính", `${day(l.birthDate)} · ${l.gender ?? "—"}`],
                  [<Phone key="c" size={16} />, "SĐT học sinh", l.studentPhone ? <a key="t" href={`tel:${l.studentPhone}`} className="font-semibold text-brand-700 hover:underline">{l.studentPhone}</a> : "—"], [<School key="d" size={16} />, "Trường đang học", l.school ?? "—"],
                  [<MapPin key="e" size={16} />, "Địa chỉ", l.address ?? "—"], [<BookOpen key="f" size={16} />, "Khóa quan tâm", l.interestText ?? "—"],
                ]],
                ["Phụ huynh", "text-emerald-700", [
                  [<Users key="g" size={16} />, "Họ tên · quan hệ", `${l.parentName ?? "—"}${l.parentRelation ? ` (${l.parentRelation})` : ""}`],
                  [<Phone key="h" size={16} />, "SĐT phụ huynh", l.parentPhone ? <a key="t2" href={`tel:${l.parentPhone}`} className="font-semibold text-brand-700 hover:underline">{l.parentPhone}</a> : "—"],
                ]],
                ["Tư vấn", "text-amber-700", [
                  [<CalendarClock key="i" size={16} />, "Việc cần làm tiếp", `${l.nextAction ?? "—"}${l.nextActionDate ? ` (${day(l.nextActionDate)})` : ""}`], [<StickyNote key="j" size={16} />, "Ghi chú", l.note ?? "—"],
                ]],
              ] as [string, string, [React.ReactNode, string, React.ReactNode][]][]).map(([title, cls, items]) => (
                <div key={title}>
                  <h3 className={clsx("mb-3 text-xs font-extrabold uppercase tracking-[.08em]", cls)}>{title}</h3>
                  <dl className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
                    {items.map(([icon, k, v]) => (
                      <div key={k} className="flex gap-3">
                        <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-500">{icon}</span>
                        <div className="min-w-0"><dt className="text-xs font-semibold text-slate-400">{k}</dt><dd className="mt-1 break-words text-[15px] font-medium leading-snug text-slate-800">{v}</dd></div>
                      </div>
                    ))}
                  </dl>
                </div>
              ))}
            </div>
          </section>
          <section className="card overflow-hidden">
            <div className="flex items-center gap-3 border-b border-slate-100 bg-gradient-to-r from-violet-50 to-white px-6 py-4">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-violet-500 text-white"><MessageSquarePlus size={20} /></span>
              <h2 className="text-lg font-extrabold">Nhật ký trao đổi</h2><span className="badge ml-auto bg-violet-100 text-violet-700">{l.contacts.length}</span>
            </div>
            <div className="px-6 py-5">
              {l.contacts.length === 0 && <p className="text-sm text-slate-500">Chưa có trao đổi nào.</p>}
              <ol className="relative space-y-5 border-l-2 border-violet-100 pl-6">
                {l.contacts.map((c) => (
                  <li key={c.id} className="relative">
                    <span className="absolute -left-[34px] top-0 grid h-6 w-6 place-items-center rounded-full bg-violet-500 text-white ring-4 ring-white">{c.channel === "Điện thoại" ? <Phone size={12} /> : <MessageCircle size={12} />}</span>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs"><b className="text-slate-700">{c.channel}</b><span className="text-slate-400">{dt(c.at)}</span><span className="badge bg-slate-100 text-slate-600">{sn(c.user)}</span></div>
                    <p className="mt-1.5 text-[15px] leading-relaxed text-slate-800">{c.content}</p>
                    {c.result && <p className="mt-1 text-sm text-emerald-700">→ {c.result}</p>}
                  </li>
                ))}
              </ol>
            </div>
          </section>
        </div>
        <div className="space-y-6">
          <section className="card overflow-hidden">
            <div className="flex items-center gap-3 border-b border-slate-100 bg-gradient-to-r from-orange-50 to-white px-5 py-4">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-orange-500 text-white"><Database size={18} /></span><h2 className="font-extrabold">Nguồn data</h2>
            </div>
            <dl className="divide-y divide-slate-100 px-5 text-sm [&>div]:py-3">
              <div><dt className="text-xs font-semibold text-slate-400">Nguồn</dt><dd className="mt-0.5 font-semibold">{l.source}</dd></div>
              {l.batch ? <>
                <div><dt className="text-xs font-semibold text-slate-400">Đợt nhập</dt><dd className="mt-0.5 font-semibold">{l.batch.source}</dd></div>
                <div><dt className="text-xs font-semibold text-slate-400">Nhập lúc · tài khoản</dt><dd className="mt-0.5">{dt(l.batch.importedAt)} · {l.batch.importedBy.fullName}</dd></div>
                <div><dt className="text-xs font-semibold text-slate-400">STT trong đợt</dt><dd className="mt-0.5">{l.seq}</dd></div>
              </> : <div><dt className="text-xs font-semibold text-slate-400">Sale tự thêm</dt><dd className="mt-0.5">{l.createdBy.fullName} · {dt(l.createdAt)}</dd></div>}
              {l.assignedAt && <div><dt className="text-xs font-semibold text-slate-400">Giao cho</dt><dd className="mt-0.5"><b>{sn(l.assignedTo)}</b> · {dt(l.assignedAt)}</dd></div>}
            </dl>
          </section>
          <section className="card overflow-hidden">
            <div className="flex items-center gap-3 border-b border-slate-100 bg-gradient-to-r from-emerald-50 to-white px-5 py-4">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-emerald-500 text-white"><GraduationCap size={18} /></span><h2 className="font-extrabold">Khóa đã chốt &amp; lớp</h2>
            </div>
            <div className="space-y-3 p-5 text-sm">
              {l.waitlist.length === 0 && <p className="text-slate-500">Chưa chốt khóa nào.</p>}
              {l.waitlist.map((w) => (
                <div key={w.id} className={clsx("rounded-xl border p-3.5", w.status === "CANCELLED" ? "border-slate-200 bg-slate-50 text-slate-400" : w.status === "PLACED" ? "border-emerald-200 bg-emerald-50/60" : "border-amber-200 bg-amber-50/60")}>
                  <div className="flex items-start justify-between gap-2"><div className="font-bold leading-snug">{w.course.name}</div>
                    {w.status === "WAITING" && <span className="badge bg-amber-100 text-amber-800">Chờ xếp lớp</span>}{w.status === "PLACED" && <span className="badge bg-emerald-100 text-emerald-800">Đã vào lớp</span>}{w.status === "CANCELLED" && <span className="badge bg-slate-200 text-slate-600">Đã hủy</span>}</div>
                  <div className="mt-1.5 text-xs leading-relaxed text-slate-500">Chốt {day(w.addedAt)} · sale {sn(w.sale)}{w.preferredTime ? ` · ${w.preferredTime}` : ""}<br />Học phí chốt: <b className="text-slate-700">{w.fee.toLocaleString("vi-VN")} đ</b></div>
                  {w.status !== "CANCELLED" && (() => { const pi = pays.get(w.id)!, rem = w.fee - pi.paid; return (
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white/70 px-2.5 py-2 text-xs ring-1 ring-slate-200">
                      <span>Đã đóng <b className="text-emerald-700">{pi.paid.toLocaleString("vi-VN")}</b> · còn nợ <b className={rem > 0 ? "text-rose-600" : "text-emerald-700"}>{rem.toLocaleString("vi-VN")}</b></span>
                      <EntryPay e={pi} accounts={accounts} canCollect={canCollect} />
                    </div>); })()}
                  {w.status === "PLACED" && <div className="mt-2 text-emerald-700">Lớp <Link className="font-bold underline" href={`/lop-hoc/${w.class?.code}`}>{w.class?.code}</Link> · vào ngày {day(w.placedAt)}</div>}
                  {w.status === "CANCELLED" && <div className="mt-1 text-xs">Lý do hủy: {w.cancelReason}</div>}
                  {manage && w.status === "WAITING" && <div className="mt-2 flex flex-wrap items-center gap-3"><PlaceButton entryId={w.id} courseId={w.courseId} studentName={l.studentName} courseName={w.course.name} classes={placeClasses} entries={waitingAll} /><ModalButton label="Hủy chờ" icon={<X size={14} />} title="Hủy chờ lớp" size="sm" variant="link"><ActionForm action={cancelWaitlist.bind(null, w.id)} danger submitLabel="Hủy chờ"><Field label="Lý do"><input name="reason" required className="input" /></Field></ActionForm></ModalButton></div>}
                </div>
              ))}
              {l.student && <div className="border-t border-slate-100 pt-3">Hồ sơ học viên: <Link className="font-semibold text-brand-700 hover:underline" href={`/hoc-sinh/${l.student.code}`}>{l.student.code} · {l.student.fullName}</Link></div>}
              {hasActive && !l.student && <div className="text-xs text-slate-500">Bấm "Xếp lớp" ở khóa đang chờ để đưa học viên vào lớp; hồ sơ học viên sẽ được tạo tự động.</div>}
            </div>
          </section>
        </div>
      </div>
    </>
  );
}
