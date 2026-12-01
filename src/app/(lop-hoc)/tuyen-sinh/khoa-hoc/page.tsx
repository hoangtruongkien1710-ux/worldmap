import { PageHeader } from "@/components/layout/app-shell";
import { TsTabs } from "@/components/tuyen-sinh/tabs";
import { db } from "@/lib/db";
import { guardPage } from "@/lib/auth/session";
import { fmtDate, toDay } from "@/lib/dates";

export const metadata = { title: "Khóa học & lớp" };
export const dynamic = "force-dynamic";

const DAY = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
const n = (v: number) => v.toLocaleString("vi-VN");

export default async function Page() {
  const user = await guardPage("lead.view");
  const [programs, classes] = await Promise.all([
    db.program.findMany({ orderBy: { order: "asc" }, include: { courses: { where: { active: true }, orderBy: { order: "asc" } } } }),
    db.class.findMany({
      where: { status: "OPEN" }, orderBy: [{ course: { program: { order: "asc" } } }, { startDate: "asc" }],
      include: { course: true, teacher: { select: { fullName: true } }, room: true, schedules: { where: { validTo: null } }, _count: { select: { enrollments: { where: { status: "ACTIVE" } } } } },
    }),
  ]);
  const open = new Map<string, number>();
  for (const c of classes) if (c.courseId) open.set(c.courseId, (open.get(c.courseId) ?? 0) + 1);
  return (
    <>
      <PageHeader title="Khóa học & lớp đang mở" subtitle="Để tư vấn: giá khóa, số buổi, lớp nào còn chỗ, lịch học và ngày khai giảng" />
      <TsTabs active="kh" manage={user.role !== "SALE"} />
      <h2 className="mb-2 text-lg font-bold">Chương trình & khóa học</h2>
      <div className="xl-wrap mb-8">
        <table className="xl min-w-[800px]">
          <thead><tr><th className="xl-fix">Khóa học</th><th>Chương trình</th><th className="text-right">Học phí</th><th>Số buổi</th><th>Thời lượng</th><th className="text-center">Sĩ số</th><th className="text-center">Lớp đang mở</th></tr></thead>
          <tbody>
            {programs.flatMap((p) => p.courses.map((c) => (
              <tr key={c.id}>
                <td className="xl-fix font-semibold" style={{ borderLeft: `4px solid ${p.color}` }}>{c.name}<div className="text-[11px] font-normal text-slate-500">{c.code}</div></td>
                <td>{p.name}</td><td className="text-right">{n(c.listedPrice)}{c.priceUnit === "SESSION" ? "/buổi" : ""}</td>
                <td>{c.sessionsMin ? (c.sessionsMax && c.sessionsMax !== c.sessionsMin ? `${c.sessionsMin}–${c.sessionsMax}` : c.sessionsMin) : "—"}</td><td>{c.durationText ?? "—"}</td>
                <td className="text-center">{c.classSizeMin ?? "?"}–{c.classSizeMax ?? "?"}</td><td className="text-center font-semibold">{open.get(c.id) ?? 0}</td>
              </tr>
            )))}
          </tbody>
        </table>
      </div>
      <h2 className="mb-2 text-lg font-bold">Lớp đang mở ({classes.length})</h2>
      <div className="xl-wrap">
        <table className="xl min-w-[900px]">
          <thead><tr><th className="xl-fix">Mã lớp</th><th>Tên lớp</th><th>Khóa học</th><th>Lịch học</th><th>Khai giảng</th><th>Giáo viên</th><th className="text-center">Sĩ số</th><th className="text-center">Còn chỗ</th></tr></thead>
          <tbody>
            {classes.map((c) => {
              const max = c.maxStudents ?? 0, cur = c._count.enrollments;
              return (
                <tr key={c.id}>
                  <td className="xl-fix font-semibold">{c.code}</td><td>{c.name}</td><td>{c.course?.name ?? "—"}</td>
                  <td>{c.schedules.slice().sort((a, b) => ((a.weekday + 6) % 7) - ((b.weekday + 6) % 7)).map((s) => `${DAY[s.weekday]} ${s.startTime}–${s.endTime}`).join(", ") || "—"}</td>
                  <td className="whitespace-nowrap">{fmtDate(toDay(c.startDate))}</td><td>{c.teacher?.fullName ?? "—"}</td>
                  <td className="text-center">{cur}{max ? `/${max}` : ""}</td>
                  <td className="text-center font-bold">{max ? <span className={max - cur <= 0 ? "text-rose-600" : "text-emerald-700"}>{Math.max(0, max - cur)}</span> : "—"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
