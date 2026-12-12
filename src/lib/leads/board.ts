import { db } from "@/lib/db";
import { addDays, toDate, toDay, WEEKDAY_SHORT } from "@/lib/dates";

export type BoardSale = { id: string; name: string };
export type Money = { sl: number; dt: number; paid: number };
export type BoardRow = {
  courseId: string; code: string; name: string; program: string; color: string; min: number; max: number; openClasses: number;
  waiting: number; placed: number; current: number; bySale: Record<string, Money>; status: "need" | "open" | "full" | "over";
  classes: BoardClass[];
};

/** Lớp đang mở của khóa: sĩ số và thời gian lớp tồn tại (khai giảng → buổi cuối theo số buổi và lịch tuần). */
export type BoardClass = { id: string; code: string; enrolled: number; max: number | null; start: string; end: string | null; totalSessions: number | null; schedule: string };

export const BOARD_STATUS: Record<BoardRow["status"], { label: string; cls: string }> = {
  need: { label: "Cần bổ sung", cls: "bg-amber-50 text-amber-700" }, open: { label: "Đủ mở lớp", cls: "bg-sky-50 text-sky-700" },
  full: { label: "Đủ sĩ số", cls: "bg-emerald-50 text-emerald-700" }, over: { label: "Cần mở thêm lớp", cls: "bg-rose-50 text-rose-700" },
};

export type EntryMoney = { fee: number; paid: number };

/** Số tiền đã đóng của một lượt chốt khóa: tổng các lần thu (chưa hủy) gắn với lượt đó, tối đa bằng học phí chốt. Thu ngay ở Tuyển sinh nên chờ xếp lớp cũng có số đã đóng. */
export async function paidByEntry(entries: { id: string; fee: number }[]) {
  const rows = entries.length ? await db.payment.groupBy({ by: ["entryId"], where: { voidedAt: null, entryId: { in: entries.map((e) => e.id) } }, _sum: { amount: true } }) : [];
  const sum = new Map(rows.map((r) => [r.entryId, r._sum.amount ?? 0]));
  return new Map(entries.map((e) => [e.id, { fee: e.fee, paid: Math.min(e.fee, sum.get(e.id) ?? 0) } as EntryMoney]));
}

/** Bảng sĩ số: mỗi khóa một dòng. Sĩ số hiện tại = đang chờ (chưa đóng tiền) + đã xếp lớp (đã đóng tiền), gộp mọi lớp đang mở của khóa; tách theo sale: số lượng (SL), doanh thu (DT), đã thanh toán. */
export async function loadBoard(from?: string, until?: string) {
  const [courses, sales, entries] = await Promise.all([
    db.course.findMany({ where: { active: true }, orderBy: [{ program: { order: "asc" } }, { order: "asc" }], include: { program: true, classes: { where: { status: "OPEN" }, orderBy: { startDate: "asc" }, select: { id: true, code: true, maxStudents: true, startDate: true, endDate: true, totalSessions: true, schedules: { where: { validTo: null }, orderBy: { weekday: "asc" }, select: { weekday: true, startTime: true, endTime: true } }, _count: { select: { enrollments: { where: { status: "ACTIVE" } } } } } } } }),
    db.user.findMany({ where: { role: "SALE", active: true }, orderBy: { shortName: "asc" }, select: { id: true, fullName: true, shortName: true } }),
    db.waitlistEntry.findMany({ where: { status: { in: ["WAITING", "PLACED"] }, ...(from || until ? { addedAt: { ...(from ? { gte: toDate(from) } : {}), ...(until ? { lt: toDate(addDays(until, 1)) } : {}) } } : {}) }, select: { id: true, courseId: true, saleId: true, status: true, fee: true, classId: true, lead: { select: { studentId: true } } } }),
  ]);
  const money = await paidByEntry(entries);
  const saleList: BoardSale[] = sales.map((s) => ({ id: s.id, name: s.shortName ?? s.fullName }));
  const rows: BoardRow[] = courses.map((c) => {
    const mine = entries.filter((e) => e.courseId === c.id);
    const waiting = mine.filter((e) => e.status === "WAITING").length, placed = mine.length - waiting;
    const bySale: Record<string, Money> = {};
    for (const e of mine) { const m = (bySale[e.saleId] ??= { sl: 0, dt: 0, paid: 0 }); m.sl++; m.dt += e.fee; m.paid += money.get(e.id)!.paid; }
    const fromClasses = c.classes.reduce((s, k) => s + (k.maxStudents ?? 0), 0);
    const max = fromClasses > 0 ? fromClasses : c.classSizeMax ?? 0;
    const min = c.classSizeMin ?? 0;
    const current = mine.length;
    const status: BoardRow["status"] = max && current > max ? "over" : max && current === max ? "full" : current >= min && current > 0 ? "open" : "need";
    const classes: BoardClass[] = c.classes.map((k) => ({
      id: k.id, code: k.code, enrolled: k._count.enrollments, max: k.maxStudents, start: toDay(k.startDate), end: k.endDate ? toDay(k.endDate) : null, totalSessions: k.totalSessions,
      schedule: k.schedules.map((s) => `${WEEKDAY_SHORT[s.weekday]} ${s.startTime}`).join(", "),
    }));
    return { courseId: c.id, code: c.code, name: c.name, program: c.program.name, color: c.program.color, min, max, openClasses: c.classes.length, waiting, placed, current, bySale, status, classes };
  }).filter((r) => r.current > 0 || r.openClasses > 0);
  const totals: Record<string, Money> = Object.fromEntries(saleList.map((s) => [s.id, { sl: 0, dt: 0, paid: 0 }]));
  for (const r of rows) for (const [id, m] of Object.entries(r.bySale)) if (totals[id]) { totals[id].sl += m.sl; totals[id].dt += m.dt; totals[id].paid += m.paid; }
  return { rows, sales: saleList, totals };
}
