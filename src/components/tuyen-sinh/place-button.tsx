import Link from "next/link";
import { School } from "lucide-react";
import { ActionForm, Field, Grid, ModalButton } from "@/components/ui/modal";
import { placeWaitlist } from "@/lib/actions/leads";
import { db } from "@/lib/db";
import { todayVN } from "@/lib/dates";

export type PlaceClass = { id: string; code: string; courseId: string | null; maxStudents: number | null; enrolled: number };

/** Lớp đang mở của các khóa cần xếp, kèm sĩ số hiện tại. */
export async function loadPlaceClasses(courseIds: string[]): Promise<PlaceClass[]> {
  if (courseIds.length === 0) return [];
  const rows = await db.class.findMany({
    where: { status: "OPEN", courseId: { in: [...new Set(courseIds)] } }, orderBy: { startDate: "asc" },
    select: { id: true, code: true, courseId: true, maxStudents: true, _count: { select: { enrollments: { where: { status: "ACTIVE" } } } } },
  });
  return rows.map((c) => ({ id: c.id, code: c.code, courseId: c.courseId, maxStudents: c.maxStudents, enrolled: c._count.enrollments }));
}

/** Nút "Xếp lớp" cho một lượt chốt khóa đang chờ (dùng ở hồ sơ tư vấn và danh sách học viên đã chốt). */
export function PlaceButton({ entryId, courseId, studentName, courseName, classes, small }: {
  entryId: string; courseId: string; studentName: string; courseName: string; classes: PlaceClass[]; small?: boolean;
}) {
  const list = classes.filter((c) => c.courseId === courseId);
  return (
    <ModalButton label="Xếp lớp" icon={<School size={small ? 14 : 15} />} title={`Xếp lớp cho ${studentName}`} subtitle={`Khóa ${courseName}`} size="sm" variant={small ? "link" : "primary"}>
      {list.length === 0 ? (
        <p className="text-sm text-slate-600">Khóa này chưa có lớp nào đang mở. <Link href="/cai-dat" className="font-semibold text-brand-700 underline">Tạo lớp ở Cài đặt</Link></p>
      ) : (
        <ActionForm action={placeWaitlist} submitLabel="Xếp vào lớp">
          <input type="hidden" name="entryIds" value={entryId} />
          <Grid>
            <Field label="Lớp"><select name="classId" required defaultValue={list.length === 1 ? list[0].id : ""} className="input"><option value="" disabled>— chọn lớp —</option>{list.map((c) => <option key={c.id} value={c.id}>{c.code} · {c.enrolled}{c.maxStudents ? `/${c.maxStudents}` : ""} học viên</option>)}</select></Field>
            <Field label="Ngày vào học"><input type="date" name="joinDate" defaultValue={todayVN()} required className="input" /></Field>
          </Grid>
        </ActionForm>
      )}
    </ModalButton>
  );
}
