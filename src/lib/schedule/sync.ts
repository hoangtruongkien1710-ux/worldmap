import type { Prisma, PrismaClient } from "@prisma/client";
import { addDays, toDate, toDay } from "../dates";
import { planSessions } from "./generate";
import { endWithCancels, sessionKey } from "./extend";
import { findClashes } from "./clash";
import { loadClashItems } from "./clash-db";
import { cancelHolidaySessions, loadHolidays } from "./holidays";

type Tx = PrismaClient | Prisma.TransactionClient;

/**
 * Đảm bảo các buổi học theo lịch cố định tồn tại trong khoảng ngày (idempotent).
 * Không động vào buổi đã có (kể cả buổi đã cho nghỉ hoặc đã điểm danh).
 */
export async function syncClassSessions(db: Tx, classId: string, range: { from: string; to: string }) {
  const cls = await db.class.findUniqueOrThrow({ where: { id: classId }, include: { schedules: true } });
  const planned = planSessions(
    cls.schedules.map((s) => ({
      weekday: s.weekday,
      startTime: s.startTime,
      endTime: s.endTime,
      validFrom: toDay(s.validFrom),
      validTo: s.validTo ? toDay(s.validTo) : null,
    })),
    range,
    toDay(cls.startDate),
    cls.endDate ? toDay(cls.endDate) : null,
  );
  if (planned.length === 0) return 0;
  const res = await db.session.createMany({
    data: planned.map((p) => ({
      classId,
      date: toDate(p.date),
      startTime: p.startTime,
      endTime: p.endTime,
      source: "SCHEDULE" as const,
    })),
    skipDuplicates: true,
  });
  // Buổi rơi vào ngày nghỉ lễ / Tết: tự cho nghỉ (lớp có số buổi cố định sẽ được lùi ngày kết thúc ở refitClassEnd).
  await cancelHolidaySessions(db, classId, await loadHolidays(db), range);
  return res.count;
}

/**
 * Lớp có số buổi cố định: tính lại ngày kết thúc sao cho đủ số buổi, BỎ QUA buổi theo lịch đã cho nghỉ.
 * Kéo dài → sinh thêm buổi theo lịch; rút lại (khôi phục buổi nghỉ) → xóa buổi theo lịch thừa ở cuối chưa điểm danh.
 * Buổi học bù / buổi thêm (MAKEUP, MANUAL) không tính và không bị đụng tới.
 */
export async function refitClassEnd(db: Tx, classId: string) {
  const cls = await db.class.findUniqueOrThrow({ where: { id: classId }, include: { schedules: true } });
  if (!cls.totalSessions) return null;
  const holidays = await loadHolidays(db);
  // Buổi theo lịch rơi vào ngày nghỉ lễ (chưa điểm danh) → cho nghỉ, để số buổi thực học luôn khớp ngày kết thúc.
  await cancelHolidaySessions(db, classId, holidays);
  const off = await db.session.findMany({ where: { classId, source: "SCHEDULE", status: "CANCELLED" }, select: { date: true, startTime: true } });
  const rules = cls.schedules.map((s) => ({ weekday: s.weekday, startTime: s.startTime, endTime: s.endTime, validFrom: toDay(s.validFrom), validTo: s.validTo ? toDay(s.validTo) : null }));
  const start = toDay(cls.startDate);
  let end = endWithCancels(rules, start, cls.totalSessions, new Set(off.map((s) => sessionKey(toDay(s.date), s.startTime))), new Set(holidays.keys()));
  if (!end) return null;
  const old = cls.endDate ? toDay(cls.endDate) : null;
  if (old && end < old) {
    await db.session.deleteMany({ where: { classId, source: "SCHEDULE", status: "SCHEDULED", date: { gt: toDate(end) }, attendance: { none: {} } } });
    // Buổi thừa đã điểm danh thì giữ lại, ngày kết thúc theo buổi đó.
    const kept = await db.session.findFirst({ where: { classId, source: "SCHEDULE", date: { gt: toDate(end) } }, orderBy: { date: "desc" }, select: { date: true } });
    if (kept) end = toDay(kept.date);
  }
  if (end !== old) await db.class.update({ where: { id: classId }, data: { endDate: toDate(end) } });
  const clashes: string[] = [];
  if (!old || end > old) {
    const from = old ? addDays(old, 1) : start;
    await syncClassSessions(db, classId, { from, to: end });
    // Buổi vừa tự thêm vẫn giữ, nhưng báo nếu trùng phòng / giáo viên với lớp khác.
    const items = await loadClashItems(db, from, end);
    for (const [id, why] of findClashes(items.filter((i) => i.classId === classId), items)) {
      const s = items.find((i) => i.id === id)!;
      clashes.push(`buổi ${s.date.split("-").reverse().join("/")} ${s.startTime}: ${why.join(", ")}`);
    }
  }
  return { old, end, clashes };
}