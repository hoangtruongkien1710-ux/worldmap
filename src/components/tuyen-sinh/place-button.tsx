import Link from "next/link";
import { School, UserPlus } from "lucide-react";
import { ActionForm, Field, Grid, ModalButton } from "@/components/ui/modal";
import { placeWaitlist } from "@/lib/actions/leads";
import { db } from "@/lib/db";
import { todayVN } from "@/lib/dates";
import { MoneyInput } from "@/components/ui/money-input";
import { paidByEntry } from "@/lib/leads/board";

export type PlaceClass = { id: string; code: string; courseId: string | null; maxStudents: number | null; enrolled: number };
export type PlaceEntry = { id: string; courseId: string; studentName: string; phone: string | null; sale: string; fee: number; paid: number };

/** Lớp đang mở của các khóa cần xếp, kèm sĩ số hiện tại. */
export async function loadPlaceClasses(courseIds: string[]): Promise<PlaceClass[]> {
  if (courseIds.length === 0) return [];
  const rows = await db.class.findMany({
    where: { status: "OPEN", courseId: { in: [...new Set(courseIds)] } }, orderBy: { startDate: "asc" },
    select: { id: true, code: true, courseId: true, maxStudents: true, _count: { select: { enrollments: { where: { status: "ACTIVE" } } } } },
  });
  return rows.map((c) => ({ id: c.id, code: c.code, courseId: c.courseId, maxStudents: c.maxStudents, enrolled: c._count.enrollments }));
}

/** Học viên đang chờ xếp lớp của các khóa (kèm số đã đóng), để chọn trong popup xếp lớp. */
export async function loadWaiting(courseIds: string[]): Promise<PlaceEntry[]> {
  if (courseIds.length === 0) return [];
  const rows = await db.waitlistEntry.findMany({
    where: { status: "WAITING", courseId: { in: [...new Set(courseIds)] } }, orderBy: { addedAt: "asc" },
    select: { id: true, courseId: true, fee: true, lead: { select: { studentName: true, studentPhone: true, parentPhone: true } }, sale: { select: { fullName: true, shortName: true } } },
  });
  const money = await paidByEntry(rows);
  return rows.map((e) => ({ id: e.id, courseId: e.courseId, studentName: e.lead.studentName, phone: e.lead.studentPhone ?? e.lead.parentPhone, sale: e.sale.shortName ?? e.sale.fullName, fee: e.fee, paid: money.get(e.id)!.paid }));
}

const n = (v: number) => v.toLocaleString("vi-VN");

/**
 * Popup xếp lớp dùng chung (Bảng sĩ số, Học viên đã chốt, hồ sơ tư vấn, trang lớp):
 * tick học viên đang chờ → chọn lớp đang mở của khóa → ngày vào học.
 */
function PlaceForm({ entries, classes, classId, checked }: { entries: PlaceEntry[]; classes: PlaceClass[]; classId?: string; checked?: string[] }) {
  if (classes.length === 0) return <p className="text-sm text-slate-600">Khóa này chưa có lớp nào đang mở. <Link href="/cai-dat" className="font-semibold text-brand-700 underline">Tạo lớp ở Cài đặt</Link></p>;
  if (entries.length === 0) return <p className="text-sm text-slate-600">Khóa này không còn học viên nào đang chờ xếp lớp.</p>;
  const def = classId ?? (classes.length === 1 ? classes[0].id : "");
  return (
    <ActionForm action={placeWaitlist} submitLabel="Xếp vào lớp">
      <Grid>
        <Field label="Lớp"><select name="classId" required defaultValue={def} className="input"><option value="" disabled>— chọn lớp —</option>{classes.map((c) => <option key={c.id} value={c.id}>{c.code} · {c.enrolled}{c.maxStudents ? `/${c.maxStudents}` : ""} học viên</option>)}</select></Field>
        <Field label="Ngày vào học"><input type="date" name="joinDate" defaultValue={todayVN()} required className="input" /></Field>
      </Grid>
      <div>
        <div className="mb-1 text-sm font-medium text-slate-700">Học viên đang chờ ({entries.length})</div>
        <div className="max-h-72 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200">
          {entries.map((e) => (
            <label key={e.id} className="flex cursor-pointer items-center gap-3 px-3 py-2 text-sm hover:bg-slate-50">
              <input type="checkbox" name="entryIds" value={e.id} defaultChecked={checked ? checked.includes(e.id) : entries.length === 1} className="h-4 w-4 accent-brand-500" />
              <span className="min-w-0 flex-1"><span className="font-semibold">{e.studentName}</span><span className="block text-xs text-slate-500">{e.phone ?? "—"} · sale {e.sale}</span></span>
              <span className={e.paid >= e.fee ? "text-xs font-semibold text-emerald-700" : e.paid ? "text-xs font-semibold text-amber-700" : "text-xs text-slate-500"}>
                {e.paid >= e.fee ? "Đã đóng đủ" : e.paid ? `Đã đóng ${n(e.paid)}/${n(e.fee)}` : "Chưa đóng"}
              </span>
            </label>
          ))}
        </div>
      </div>
      <div className="space-y-2 rounded-xl border border-slate-200 p-3">
        <label className="flex items-start gap-2 text-sm text-slate-700"><input type="checkbox" name="prorata" value="1" className="mt-0.5 h-4 w-4 accent-brand-500" />
          <span>Vào lớp giữa khóa: tính học phí theo buổi còn lại<span className="block text-xs text-slate-500">Gợi ý = học phí đã chốt × số buổi còn lại (từ ngày vào học) / tổng số buổi, làm tròn tới 1.000đ. Số đã thu không được vượt học phí mới.</span></span></label>
        <Field label="Hoặc sửa tay học phí mới (khi xếp 1 học viên)" hint="Để trống để dùng gợi ý"><MoneyInput name="newFee" label="Học phí mới" placeholder="VD 2.229.000" /></Field>
      </div>
      <label className="flex items-center gap-2 text-sm text-slate-600"><input type="checkbox" name="confirmClash" className="h-4 w-4 accent-brand-500" />Vẫn xếp dù học viên trùng giờ với lớp khác đang học</label>
    </ActionForm>
  );
}

/** Nút "Xếp lớp" cho cả một khóa (Bảng sĩ số) hoặc cho một lớp cụ thể (trang lớp: `classId`). */
export function PlaceCourseButton({ courseId, courseName, classes, entries, classId, label = "Xếp lớp", big }: {
  courseId: string; courseName: string; classes: PlaceClass[]; entries: PlaceEntry[]; classId?: string; label?: string; big?: boolean;
}) {
  return (
    <ModalButton label={label} icon={big ? <UserPlus size={16} /> : <School size={14} />} title={`Xếp lớp · khóa ${courseName}`} subtitle="Tick học viên đang chờ rồi chọn lớp" size="lg"
      variant={big ? "primary" : "btn"} className={big ? undefined : "!px-2 !py-1 text-xs"}>
      <PlaceForm entries={entries.filter((e) => e.courseId === courseId)} classes={classes.filter((c) => c.courseId === courseId)} classId={classId} />
    </ModalButton>
  );
}

/** Nút "Xếp lớp" cho một lượt chốt khóa đang chờ (hồ sơ tư vấn, Học viên đã chốt): cùng popup, học viên đó đã được tick sẵn. */
export function PlaceButton({ entryId, courseId, studentName, courseName, classes, small, entries }: {
  entryId: string; courseId: string; studentName: string; courseName: string; classes: PlaceClass[]; small?: boolean; entries?: PlaceEntry[];
}) {
  const list = (entries ?? []).filter((e) => e.courseId === courseId);
  const mine = list.some((e) => e.id === entryId) ? list : [{ id: entryId, courseId, studentName, phone: null, sale: "—", fee: 0, paid: 0 }, ...list];
  return (
    <ModalButton label="Xếp lớp" icon={<School size={small ? 14 : 15} />} title={`Xếp lớp · khóa ${courseName}`} subtitle="Tick học viên đang chờ rồi chọn lớp" size="lg" variant={small ? "link" : "primary"}>
      <PlaceForm entries={mine} classes={classes.filter((c) => c.courseId === courseId)} checked={[entryId]} />
    </ModalButton>
  );
}
