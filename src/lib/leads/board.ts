import { db } from "@/lib/db";
import { toDate } from "@/lib/dates";

export type BoardSale = { id: string; name: string };
export type BoardRow = {
  courseId: string; code: string; name: string; program: string; color: string; min: number; max: number; openClasses: number;
  waiting: number; placed: number; current: number; bySale: Record<string, number>; status: "need" | "open" | "full" | "over";
};

export const BOARD_STATUS: Record<BoardRow["status"], { label: string; cls: string }> = {
  need: { label: "Cần bổ sung", cls: "bg-amber-50 text-amber-700" }, open: { label: "Đủ mở lớp", cls: "bg-sky-50 text-sky-700" },
  full: { label: "Đủ sĩ số", cls: "bg-emerald-50 text-emerald-700" }, over: { label: "Cần mở thêm lớp", cls: "bg-rose-50 text-rose-700" },
};

/** Bảng sĩ số: mỗi khóa một dòng. Sĩ số hiện tại = đang chờ + đã xếp lớp (gộp mọi lớp đang mở của khóa), tách theo sale. */
export async function loadBoard(until?: string) {
  const [courses, sales, entries] = await Promise.all([
    db.course.findMany({ where: { active: true }, orderBy: [{ program: { order: "asc" } }, { order: "asc" }], include: { program: true, classes: { where: { status: "OPEN" }, select: { maxStudents: true } } } }),
    db.user.findMany({ where: { role: "SALE", active: true }, orderBy: { shortName: "asc" }, select: { id: true, fullName: true, shortName: true } }),
    db.waitlistEntry.findMany({ where: { status: { in: ["WAITING", "PLACED"] }, ...(until ? { addedAt: { lte: toDate(until) } } : {}) }, select: { courseId: true, saleId: true, status: true } }),
  ]);
  const saleList: BoardSale[] = sales.map((s) => ({ id: s.id, name: s.shortName ?? s.fullName }));
  const rows: BoardRow[] = courses.map((c) => {
    const mine = entries.filter((e) => e.courseId === c.id);
    const waiting = mine.filter((e) => e.status === "WAITING").length, placed = mine.length - waiting;
    const bySale: Record<string, number> = {};
    for (const e of mine) bySale[e.saleId] = (bySale[e.saleId] ?? 0) + 1;
    const fromClasses = c.classes.reduce((s, k) => s + (k.maxStudents ?? 0), 0);
    const max = fromClasses > 0 ? fromClasses : c.classSizeMax ?? 0;
    const min = c.classSizeMin ?? 0;
    const current = mine.length;
    const status: BoardRow["status"] = max && current > max ? "over" : max && current === max ? "full" : current >= min && current > 0 ? "open" : "need";
    return { courseId: c.id, code: c.code, name: c.name, program: c.program.name, color: c.program.color, min, max, openClasses: c.classes.length, waiting, placed, current, bySale, status };
  }).filter((r) => r.current > 0 || r.openClasses > 0);
  return { rows, sales: saleList };
}
