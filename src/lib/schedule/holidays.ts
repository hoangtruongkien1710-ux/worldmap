import type { Prisma, PrismaClient } from "@prisma/client";
import { addDays } from "../dates";

// Chỉ import tương đối: seed cũng sinh buổi học qua syncClassSessions.
type Tx = PrismaClient | Prisma.TransactionClient;

export const HOLIDAY_KEY = "calendar.holidays";
export const HOLIDAY_REASON = "Nghỉ lễ";
export type Holiday = { date: string; name: string };

/**
 * Lịch nghỉ mặc định 2027 (dùng khi admin chưa lưu lịch riêng). Tết Đinh Mùi: mùng 1 = 06/02/2027.
 * Các ngày theo âm lịch / ngày nghỉ bù là DỰ KIẾN – admin sửa theo thông báo chính thức ở Cài đặt.
 */
export const DEFAULT_HOLIDAYS_TEXT = [
  "01/01/2027 Tết Dương lịch",
  "04/02/2027-10/02/2027 Tết Nguyên đán Đinh Mùi (28 Tết – mùng 5, dự kiến)",
  "16/04/2027 Giỗ Tổ Hùng Vương (10/3 âm lịch, dự kiến)",
  "30/04/2027-01/05/2027 Giải phóng miền Nam, Quốc tế Lao động",
  "02/09/2027-03/09/2027 Quốc khánh (dự kiến nghỉ thêm 03/09)",
].join("\n");

const DMY = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/;
const iso = (s: string) => {
  const m = DMY.exec(s.trim());
  if (!m) return null;
  const d = `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  const t = new Date(`${d}T00:00:00Z`);
  return !Number.isNaN(t.getTime()) && t.toISOString().slice(0, 10) === d ? d : null;
};

/** Đọc lịch nghỉ dạng chữ: mỗi dòng "dd/MM/yyyy Tên" hoặc "dd/MM/yyyy-dd/MM/yyyy Tên". Trả về từng ngày + lỗi theo dòng. */
export function parseHolidays(text: string): { days: Holiday[]; errors: string[] } {
  const days: Holiday[] = [];
  const errors: string[] = [];
  text.split(/\r?\n/).forEach((raw, i) => {
    const line = raw.trim();
    if (!line) return;
    const m = /^(\d{1,2}\/\d{1,2}\/\d{4})(?:\s*[-–]\s*(\d{1,2}\/\d{1,2}\/\d{4}))?\s+(.+)$/.exec(line);
    const from = m && iso(m[1]);
    const to = m && (m[2] ? iso(m[2]) : from);
    if (!m || !from || !to) return void errors.push(`Dòng ${i + 1}: cần dạng "dd/MM/yyyy Tên" hoặc "dd/MM/yyyy-dd/MM/yyyy Tên".`);
    if (to < from) return void errors.push(`Dòng ${i + 1}: ngày kết thúc trước ngày bắt đầu.`);
    let d = from;
    for (let n = 0; d <= to && n < 31; n++, d = addDays(d, 1)) days.push({ date: d, name: m[3].trim().slice(0, 100) });
    if (d <= to) errors.push(`Dòng ${i + 1}: một đợt nghỉ tối đa 31 ngày.`);
  });
  return { days, errors };
}

/** Lịch nghỉ đang dùng: bản admin đã lưu, chưa lưu thì dùng mặc định. */
export async function loadHolidayText(tx: Tx): Promise<string> {
  const s = await tx.setting.findUnique({ where: { key: HOLIDAY_KEY } });
  return typeof s?.value === "string" ? s.value : DEFAULT_HOLIDAYS_TEXT;
}

export async function loadHolidays(tx: Tx): Promise<Map<string, string>> {
  return new Map(parseHolidays(await loadHolidayText(tx)).days.map((h) => [h.date, h.name]));
}

/** Cho nghỉ các buổi theo lịch (chưa điểm danh) rơi vào ngày nghỉ lễ trong khoảng ngày. */
export async function cancelHolidaySessions(tx: Tx, classId: string, holidays: Map<string, string>, range?: { from: string; to: string }) {
  const dates = [...holidays.keys()].filter((d) => !range || (d >= range.from && d <= range.to));
  if (!dates.length) return 0;
  const hit = await tx.session.findMany({
    where: { classId, source: "SCHEDULE", status: "SCHEDULED", attendance: { none: {} }, date: { in: dates.map((d) => new Date(`${d}T00:00:00Z`)) } },
    select: { id: true, date: true },
  });
  for (const s of hit) {
    const name = holidays.get(s.date.toISOString().slice(0, 10)) ?? "";
    await tx.session.update({ where: { id: s.id }, data: { status: "CANCELLED", cancelReason: `${HOLIDAY_REASON}: ${name}`.slice(0, 200) } });
  }
  return hit.length;
}
