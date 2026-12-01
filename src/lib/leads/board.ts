import { db } from "@/lib/db";
import { toDate } from "@/lib/dates";

export type BoardSale = { id: string; name: string };
export type Money = { sl: number; dt: number; paid: number };
export type BoardRow = {
  courseId: string; code: string; name: string; program: string; color: string; min: number; max: number; openClasses: number;
  waiting: number; placed: number; current: number; bySale: Record<string, Money>; status: "need" | "open" | "full" | "over";
};

export const BOARD_STATUS: Record<BoardRow["status"], { label: string; cls: string }> = {
  need: { label: "Cần bổ sung", cls: "bg-amber-50 text-amber-700" }, open: { label: "Đủ mở lớp", cls: "bg-sky-50 text-sky-700" },
  full: { label: "Đủ sĩ số", cls: "bg-emerald-50 text-emerald-700" }, over: { label: "Cần mở thêm lớp", cls: "bg-rose-50 text-rose-700" },
};

export type EntryMoney = { fee: number; paid: number };

/** Số tiền đã đóng của một lượt chốt khóa: chỉ tính khi đã xếp lớp (tiền thu qua màn Học phí), tối đa bằng học phí chốt. */
export async function paidByEntry(entries: { id: string; fee: number; status: string; classId: string | null; lead: { studentId: string | null } }[]) {
  const placed = entries.filter((e) => e.status === "PLACED" && e.classId && e.lead.studentId);
  const pays = placed.length
    ? await db.payment.findMany({ where: { voidedAt: null, classId: { in: [...new Set(placed.map((e) => e.classId!))] }, invoice: { studentId: { in: [...new Set(placed.map((e) => e.lead.studentId!))] } } }, select: { classId: true, amount: true, invoice: { select: { studentId: true } } } })
    : [];
  const sum = new Map<string, number>();
  for (const p of pays) { const k = `${p.invoice.studentId}|${p.classId}`; sum.set(k, (sum.get(k) ?? 0) + p.amount); }
  return new Map(entries.map((e) => [e.id, { fee: e.fee, paid: e.status === "PLACED" ? Math.min(e.fee, sum.get(`${e.lead.studentId}|${e.classId}`) ?? 0) : 0 } as EntryMoney]));
}

/** Bảng sĩ số: mỗi khóa một dòng. Sĩ số hiện tại = đang chờ (chưa đóng tiền) + đã xếp lớp (đã đóng tiền), gộp mọi lớp đang mở của khóa; tách theo sale: số lượng (SL), doanh thu (DT), đã thanh toán. */
export async function loadBoard(until?: string) {
  const [courses, sales, entries] = await Promise.all([
    db.course.findMany({ where: { active: true }, orderBy: [{ program: { order: "asc" } }, { order: "asc" }], include: { program: true, classes: { where: { status: "OPEN" }, select: { maxStudents: true } } } }),
    db.user.findMany({ where: { role: "SALE", active: true }, orderBy: { shortName: "asc" }, select: { id: true, fullName: true, shortName: true } }),
    db.waitlistEntry.findMany({ where: { status: { in: ["WAITING", "PLACED"] }, ...(until ? { addedAt: { lte: toDate(until) } } : {}) }, select: { id: true, courseId: true, saleId: true, status: true, fee: true, classId: true, lead: { select: { studentId: true } } } }),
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
    return { courseId: c.id, code: c.code, name: c.name, program: c.program.name, color: c.program.color, min, max, openClasses: c.classes.length, waiting, placed, current, bySale, status };
  }).filter((r) => r.current > 0 || r.openClasses > 0);
  const totals: Record<string, Money> = Object.fromEntries(saleList.map((s) => [s.id, { sl: 0, dt: 0, paid: 0 }]));
  for (const r of rows) for (const [id, m] of Object.entries(r.bySale)) if (totals[id]) { totals[id].sl += m.sl; totals[id].dt += m.dt; totals[id].paid += m.paid; }
  return { rows, sales: saleList, totals };
}
