import type { Prisma, PrismaClient } from "@prisma/client";

type Db = PrismaClient | Prisma.TransactionClient;
const pad = (n: number, w = 2) => String(n).padStart(w, "0");

/** Viết tắt mã khóa để làm mã lớp: "HSK 1" → "HSK1", "IELTS M1" → "IM1", "IELTS FDN" → "IFDN". */
export function courseAbbr(code: string) {
  const c = code.toUpperCase().replace(/[^A-Z0-9 ]/g, "").trim();
  const s = c.startsWith("IELTS ") ? "I" + c.slice(6) : c;
  return s.replace(/\s+/g, "").slice(0, 8) || "LOP";
}

/** Mã lớp tự tạo: VIẾTTẮT-yymm-số thứ tự, VD HSK1-2612-01 (yymm = tháng khai giảng). */
export async function nextClassCode(db: Db, courseCode: string, startDate: string) {
  const prefix = `${courseAbbr(courseCode)}-${startDate.slice(2, 4)}${startDate.slice(5, 7)}`;
  const same = await db.class.findMany({ where: { code: { startsWith: prefix } }, select: { code: true } });
  const max = same.reduce((m, c) => Math.max(m, Number(/-(\d+)$/.exec(c.code.slice(prefix.length))?.[1] ?? 0)), 0);
  const n = max + 1;
  return { code: `${prefix}-${pad(n)}`, seq: n, yymm: prefix.slice(-4) };
}

/** Mã khóa tự tạo: MÃCHƯƠNGTRÌNH-số thứ tự, VD HSK-05. */
export async function nextCourseCode(db: Db, programId: string) {
  const program = await db.program.findUniqueOrThrow({ where: { id: programId } });
  const base = program.code.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const all = await db.course.findMany({ where: { code: { startsWith: `${base}-` } }, select: { code: true } });
  const max = all.reduce((m, c) => Math.max(m, Number(/-(\d+)$/.exec(c.code)?.[1] ?? 0)), 0);
  return `${base}-${pad(max + 1)}`;
}
