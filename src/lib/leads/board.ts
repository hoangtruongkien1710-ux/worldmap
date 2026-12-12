import { db } from "@/lib/db";
import { toDate, toDay, WEEKDAY_SHORT } from "@/lib/dates";

export type BoardSale = { id: string; name: string };
export type Money = { sl: number; dt: number; paid: number };
export type BoardRow = {
  key: string; kind: "class" | "waiting";
  courseId: string; code: string; name: string; program: string; color: string;
  /** Hàng lớp: thông tin lớp; hàng "Chưa xếp lớp": null. */
  cls: BoardClass | null;
  min: number; max: number; current: number; bySale: Record<string, Money>; status: "need" | "open" | "full" | "over";
  /** Số học viên đang chờ của khóa (để hiện nút Xếp lớp ở hàng "Chưa xếp lớp"). */
  waiting: number;
};

/** Lớp: sĩ số và thời gian lớp tồn tại (khai giảng → buổi cuối theo số buổi và lịch tuần). */
export type BoardClass = { id: string; code: string; enrolled: number; max: number | null; start: string; end: string | null; totalSessions: number | null; schedule: string; open: boolean };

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

/**
 * Bảng sĩ số THEO LỚP: mỗi lớp đang mở một hàng (sĩ số = học viên đã xếp vào lớp đó / sĩ số tối đa của lớp),
 * học viên đã chốt mà chưa xếp lớp của mỗi khóa vào một hàng "Chưa xếp lớp" ngay dưới các lớp của khóa.
 * Tách theo sale: số lượng (SL), doanh thu (DT), đã thanh toán. Tổng cuối bằng tổng mọi lượt chốt khóa.
 */
export async function loadBoard(until?: string) {
  const classSelect = { id: true, code: true, status: true, courseId: true, maxStudents: true, startDate: true, endDate: true, totalSessions: true, schedules: { where: { validTo: null }, orderBy: { weekday: "asc" as const }, select: { weekday: true, startTime: true, endTime: true } }, _count: { select: { enrollments: { where: { status: "ACTIVE" as const } } } } };
  const [courses, sales, entries] = await Promise.all([
    db.course.findMany({ where: { active: true }, orderBy: [{ program: { order: "asc" } }, { order: "asc" }], include: { program: true, classes: { where: { status: "OPEN" }, orderBy: { startDate: "asc" }, select: classSelect } } }),
    db.user.findMany({ where: { role: "SALE", active: true }, orderBy: { shortName: "asc" }, select: { id: true, fullName: true, shortName: true } }),
    db.waitlistEntry.findMany({ where: { status: { in: ["WAITING", "PLACED"] }, ...(until ? { addedAt: { lte: toDate(until) } } : {}) }, select: { id: true, courseId: true, saleId: true, status: true, fee: true, classId: true, lead: { select: { studentId: true } } } }),
  ]);
  const money = await paidByEntry(entries);
  const saleList: BoardSale[] = sales.map((s) => ({ id: s.id, name: s.shortName ?? s.fullName }));
  // Lớp đã kết thúc nhưng còn lượt chốt trỏ tới: vẫn hiện để tổng khớp.
  const known = new Set(courses.flatMap((c) => c.classes.map((k) => k.id)));
  const extraIds = [...new Set(entries.map((e) => e.classId).filter((id): id is string => !!id && !known.has(id)))];
  const extra = extraIds.length ? await db.class.findMany({ where: { id: { in: extraIds } }, orderBy: { startDate: "asc" }, select: classSelect }) : [];
  const toCls = (k: (typeof extra)[number]): BoardClass => ({
    id: k.id, code: k.code, enrolled: k._count.enrollments, max: k.maxStudents, start: toDay(k.startDate), end: k.endDate ? toDay(k.endDate) : null, totalSessions: k.totalSessions,
    schedule: k.schedules.map((s) => `${WEEKDAY_SHORT[s.weekday]} ${s.startTime}`).join(", "), open: k.status === "OPEN",
  });
  const sum = (list: typeof entries) => {
    const bySale: Record<string, Money> = {};
    for (const e of list) { const m = (bySale[e.saleId] ??= { sl: 0, dt: 0, paid: 0 }); m.sl++; m.dt += e.fee; m.paid += money.get(e.id)!.paid; }
    return bySale;
  };
  const rows: BoardRow[] = [];
  for (const c of courses) {
    const mine = entries.filter((e) => e.courseId === c.id);
    const waitingList = mine.filter((e) => e.status === "WAITING" || !e.classId);
    const base = { courseId: c.id, code: c.code, name: c.name, program: c.program.name, color: c.program.color, waiting: waitingList.length };
    const min = c.classSizeMin ?? 0;
    const classes = [...c.classes, ...extra.filter((k) => k.courseId === c.id)];
    for (const k of classes) {
      const placed = mine.filter((e) => e.status === "PLACED" && e.classId === k.id);
      const max = k.maxStudents ?? c.classSizeMax ?? 0;
      const current = placed.length;
      const status: BoardRow["status"] = max && current > max ? "over" : max && current === max ? "full" : current >= min && current > 0 ? "open" : "need";
      rows.push({ ...base, key: k.id, kind: "class", cls: toCls(k), min, max, current, bySale: sum(placed), status });
    }
    if (waitingList.length > 0) rows.push({ ...base, key: `${c.id}-cho`, kind: "waiting", cls: null, min, max: 0, current: waitingList.length, bySale: sum(waitingList), status: "need" });
  }
  const totals: Record<string, Money> = Object.fromEntries(saleList.map((s) => [s.id, { sl: 0, dt: 0, paid: 0 }]));
  for (const r of rows) for (const [id, m] of Object.entries(r.bySale)) if (totals[id]) { totals[id].sl += m.sl; totals[id].dt += m.dt; totals[id].paid += m.paid; }
  return { rows, sales: saleList, totals };
}