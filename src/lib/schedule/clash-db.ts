import type { Prisma, PrismaClient } from "@prisma/client";
import { toDate, toDay } from "../dates";
import { findClashes, type ClashItem } from "./clash";

type Tx = PrismaClient | Prisma.TransactionClient;

/** Các buổi đang học (không tính buổi nghỉ) của lớp đang mở trong khoảng ngày, kèm phòng và giáo viên của lớp. */
export async function loadClashItems(db: Tx, from: string, to: string): Promise<ClashItem[]> {
  const rows = await db.session.findMany({
    where: { status: "SCHEDULED", date: { gte: toDate(from), lte: toDate(to) }, class: { status: "OPEN" } },
    select: { id: true, date: true, startTime: true, endTime: true, classId: true, class: { select: { code: true, roomId: true, teacherId: true, room: { select: { name: true } }, teacher: { select: { fullName: true } } } } },
  });
  return rows.map((s) => ({
    id: s.id, classId: s.classId, classCode: s.class.code, date: toDay(s.date), startTime: s.startTime, endTime: s.endTime,
    roomId: s.class.roomId, roomName: s.class.room?.name, teacherId: s.class.teacherId, teacherName: s.class.teacher?.fullName,
  }));
}

/** Buổi nào trong khoảng ngày bị trùng phòng / giáo viên với lớp khác: id buổi → các lý do. */
export async function clashesInRange(db: Tx, from: string, to: string) {
  const items = await loadClashItems(db, from, to);
  return findClashes(items, items);
}