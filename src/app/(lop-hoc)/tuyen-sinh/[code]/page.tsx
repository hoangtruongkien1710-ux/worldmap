import Link from "next/link";
import { notFound } from "next/navigation";
import clsx from "clsx";
import { MessageSquarePlus, Pencil, UserCog, GraduationCap } from "lucide-react";
import { PageHeader } from "@/components/layout/app-shell";
import { ActionForm, Field, Grid, ModalButton } from "@/components/ui/modal";
import { LeadFields, CourseFields } from "@/components/tuyen-sinh/lead-fields";
import { db } from "@/lib/db";
import { guardPage } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { fmtDate } from "@/lib/dates";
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
    work ? db.course.findMany({ where: { active: true }, orderBy: [{ program: { order: "asc" } }, { order: "asc" }], select: { id: true, code: true, name: true } }) : [],
  ]);
  const sn = (s: { fullName: string; shortName: string | null } | null) => (s ? s.shortName ?? s.fullName : "Chưa giao");
  const hasActive = l.waitlist.some((w) => w.status !== "CANCELLED");

  return (
    <>
      <PageHeader title={l.studentName} subtitle={`${l.code} · Sale phụ trách: ${sn(l.assignedTo)}${own ? "" : " · bạn chỉ xem được hồ sơ này"}`}
        actions={<>
          <Link href="/tuyen-sinh" className="btn">‹ Danh sách</Link>
          {work && <ModalButton label="Ghi trao đổi" icon={<MessageSquarePlus size={16} />} title="Ghi lần trao đổi với phụ huynh / học sinh" variant="primary">
            <ActionForm action={logContact.bind(null, l.id)} submitLabel="Lưu trao đổi">
              <Grid>
                <Field label="Kênh"><select name="channel" className="input">{CHANNELS.map((c) => <option key={c}>{c}</option>)}</select></Field>
                <Field label="Trạng thái sau trao đổi"><select name="status" defaultValue={l.status === "REGISTERED" ? "REGISTERED" : l.status} className="input" disabled={l.status === "REGISTERED"}>{LEAD_STATUS.filter((s) => s !== "REGISTERED" || l.status === "REGISTERED").map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}</select></Field>
              </Grid>
              <Field label="Nội dung trao đổi"><textarea name="content" required rows={3} maxLength={500} className="input" /></Field>
              <Field label="Kết quả"><input name="result" className="input" /></Field>
              <Grid>
                <Field label="Việc cần làm tiếp"><input name="nextAction" defaultValue={l.nextAction ?? ""} className="input" /></Field>
                <Field label="Hẹn ngày"><input type="date" name="nextActionDate" defaultValue={l.nextActionDate?.toISOString().slice(0, 10) ?? ""} className="input" /></Field>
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

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <section className="card p-4">
            <h2 className="mb-3 font-bold">Thông tin</h2>
            <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
              {([["Trạng thái", <span key="s" className={clsx("badge", STATUS_CLS[l.status])}>{STATUS_LABEL[l.status]}</span>], ["Ngày đăng ký", day(l.receivedAt)], ["SĐT học sinh", l.studentPhone ? <a key="studentPhone" href={`tel:${l.studentPhone}`} className="font-medium text-brand-700 hover:underline">{l.studentPhone}</a> : "—"], ["Ngày sinh · giới tính", `${day(l.birthDate)} · ${l.gender ?? "—"}`],
                ["Phụ huynh", `${l.parentName ?? "—"}${l.parentRelation ? ` (${l.parentRelation})` : ""}`], ["SĐT phụ huynh", l.parentPhone ? <a key="parentPhone" href={`tel:${l.parentPhone}`} className="font-medium text-brand-700 hover:underline">{l.parentPhone}</a> : "—"], ["Trường", l.school ?? "—"], ["Địa chỉ", l.address ?? "—"],
                ["Khóa quan tâm", l.interestText ?? "—"], ["Việc cần làm tiếp", `${l.nextAction ?? "—"}${l.nextActionDate ? ` (${day(l.nextActionDate)})` : ""}`], ["Ghi chú", l.note ?? "—"]] as [string, React.ReactNode][]).map(([k, v]) => (
                <div key={k}><dt className="text-xs font-semibold text-slate-500">{k}</dt><dd>{v}</dd></div>
              ))}
            </dl>
          </section>
          <section className="card p-4">
            <h2 className="mb-3 font-bold">Nhật ký trao đổi ({l.contacts.length})</h2>
            {l.contacts.length === 0 && <p className="text-sm text-slate-500">Chưa có trao đổi nào.</p>}
            <ol className="space-y-3 border-l-2 border-slate-200 pl-4">
              {l.contacts.map((c) => (
                <li key={c.id} className="text-sm"><div className="text-xs text-slate-500">{dt(c.at)} · {c.channel} · {sn(c.user)}</div><div>{c.content}</div>{c.result && <div className="text-slate-600">→ {c.result}</div>}</li>
              ))}
            </ol>
          </section>
        </div>
        <div className="space-y-5">
          <section className="card p-4 text-sm">
            <h2 className="mb-3 font-bold">Nguồn data</h2>
            <div>Nguồn: <b>{l.source}</b></div>
            {l.batch ? <><div>Đợt nhập: <b>{l.batch.source}</b></div><div>Nhập lúc: {dt(l.batch.importedAt)}</div><div>Tài khoản nhập: {l.batch.importedBy.fullName}</div><div>STT trong đợt: {l.seq}</div></> : <div>Do sale tự thêm ({l.createdBy.fullName}) lúc {dt(l.createdAt)}</div>}
            {l.assignedAt && <div>Giao cho {sn(l.assignedTo)} lúc {dt(l.assignedAt)}</div>}
          </section>
          <section className="card p-4 text-sm">
            <h2 className="mb-3 font-bold">Khóa đã chốt &amp; lớp</h2>
            {l.waitlist.length === 0 && <p className="text-slate-500">Chưa chốt khóa nào.</p>}
            <ul className="space-y-3">
              {l.waitlist.map((w) => (
                <li key={w.id} className={clsx(w.status === "CANCELLED" && "text-slate-400 line-through")}>
                  <div className="font-semibold">{w.course.code} · {w.course.name}</div>
                  <div className="text-xs text-slate-500">Chốt {day(w.addedAt)} · {sn(w.sale)}{w.preferredTime ? ` · ${w.preferredTime}` : ""}</div>
                  {w.status === "WAITING" && <div className="text-amber-700">Đang chờ xếp lớp</div>}
                  {w.status === "PLACED" && <div className="text-emerald-700">Đã vào lớp <Link className="font-semibold underline" href={`/lop-hoc/${w.class?.code}`}>{w.class?.code}</Link> ngày {day(w.placedAt)}</div>}
                  {w.status === "CANCELLED" && <div className="text-xs">Hủy chờ: {w.cancelReason}</div>}
                  {manage && w.status === "WAITING" && <div className="mt-1"><ModalButton label="Hủy chờ" title="Hủy chờ lớp" size="sm" variant="link"><ActionForm action={cancelWaitlist.bind(null, w.id)} danger submitLabel="Hủy chờ"><Field label="Lý do"><input name="reason" required className="input" /></Field></ActionForm></ModalButton></div>}
                </li>
              ))}
            </ul>
            {l.student && <div className="mt-3 border-t border-slate-100 pt-3">Hồ sơ học viên: <Link className="font-semibold text-brand-700 hover:underline" href={`/hoc-sinh/${l.student.code}`}>{l.student.code} · {l.student.fullName}</Link></div>}
            {hasActive && !l.student && <div className="mt-3 text-xs text-slate-500">Hồ sơ học viên sẽ được tạo khi admin xếp lớp.</div>}
          </section>
        </div>
      </div>
    </>
  );
}
