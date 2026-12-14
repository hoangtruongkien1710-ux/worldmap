"use server";

import { db } from "@/lib/db";
import { requirePermission, requireUser } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { fmtDate, todayVN, toDate, toDay } from "@/lib/dates";
import { refitClassEnd } from "@/lib/schedule/sync";
import { loadClashItems } from "@/lib/schedule/clash-db";
import { findClashes } from "@/lib/schedule/clash";
import type { ActionResult } from "@/components/ui/modal";
import type { AttendanceStatus } from "@prisma/client";
import { audit, day, opt, req, run, str, time, UserError } from "./util";

const PATHS = ["/lop-hoc", "/lich-hoc", "/hoc-sinh", "/"];

/** Lưu điểm danh một buổi: trạng thái từng học viên + nội dung dạy, bài tập. */
export async function saveAttendance(sessionId: string, _: ActionResult, f: FormData) {
  return run(async () => {
    const user = await requirePermission("attendance.take");
    const s = await db.session.findUniqueOrThrow({ where: { id: sessionId }, include: { class: true } });
    if (user.role === "TEACHER" && s.class.teacherId !== user.id) throw new UserError("Bạn chỉ điểm danh được lớp mình dạy.");
    if (s.status === "CANCELLED") throw new UserError("Buổi này đã cho nghỉ.");
    if (s.date > toDate(todayVN())) throw new UserError("Chưa đến ngày học, chưa điểm danh được.");
    const rows: { studentId: string; status: AttendanceStatus; note: string | null }[] = [];
    for (const [k, v] of f.entries()) {
      if (!k.startsWith("st_")) continue;
      const status = String(v);
      if (!["PRESENT", "EXCUSED", "ABSENT"].includes(status)) continue;
      const studentId = k.slice(3);
      rows.push({ studentId, status: status as AttendanceStatus, note: opt(f, `note_${studentId}`) });
    }
    await db.$transaction(async (tx) => {
      for (const r of rows) {
        await tx.attendance.upsert({
          where: { sessionId_studentId: { sessionId, studentId: r.studentId } },
          update: { status: r.status, note: r.note, updatedById: user.id },
          create: { sessionId, studentId: r.studentId, status: r.status, note: r.note, updatedById: user.id },
        });
      }
      await tx.session.update({ where: { id: sessionId }, data: { taughtContent: opt(f, "taughtContent"), homework: opt(f, "homework") } });
    });
    await audit(user.id, "attendance", "Session", sessionId, { n: rows.length });
    return `Đã lưu điểm danh ${rows.length} học viên.`;
  }, PATHS);
}

/** Sửa điểm danh của một học viên ở một buổi (bấm ô trong bảng điểm danh), kể cả buổi đã lưu. */
export async function setAttendanceOne(sessionId: string, studentId: string, status: string, note?: string): Promise<ActionResult> {
  return run(async () => {
    const user = await requirePermission("attendance.take");
    if (!["PRESENT", "EXCUSED", "ABSENT"].includes(status)) throw new UserError("Trạng thái không hợp lệ.");
    const s = await db.session.findUniqueOrThrow({ where: { id: sessionId }, include: { class: true } });
    if (user.role === "TEACHER" && s.class.teacherId !== user.id) throw new UserError("Bạn chỉ điểm danh được lớp mình dạy.");
    if (s.status === "CANCELLED") throw new UserError("Buổi này đã cho nghỉ.");
    if (s.date > toDate(todayVN())) throw new UserError("Chưa đến ngày học, chưa điểm danh được.");
    const en = await db.enrollment.findFirst({ where: { classId: s.classId, studentId, joinDate: { lte: s.date }, OR: [{ leaveDate: null }, { leaveDate: { gte: s.date } }] } });
    if (!en) throw new UserError("Học viên chưa học lớp này vào ngày đó.");
    const n = (note ?? "").trim();
    if (n.length > 200) throw new UserError("Ghi chú tối đa 200 ký tự.");
    if (/ {2,}/.test(n)) throw new UserError("Ghi chú không được có 2 dấu cách liền nhau.");
    await db.attendance.upsert({
      where: { sessionId_studentId: { sessionId, studentId } },
      update: { status: status as AttendanceStatus, note: n || null, updatedById: user.id },
      create: { sessionId, studentId, status: status as AttendanceStatus, note: n || null, updatedById: user.id },
    });
    await audit(user.id, "attendance-one", "Session", sessionId, { studentId, status });
    return "Đã lưu điểm danh.";
  }, PATHS);
}

export async function cancelSession(sessionId: string, _: ActionResult, f: FormData) {
  return run(async () => {
    // Quản lý/admin cho nghỉ mọi buổi; giáo viên tự cho nghỉ buổi CHƯA diễn ra của lớp mình dạy (không cần duyệt).
    const user = await requireUser();
    const was = await db.session.findUniqueOrThrow({ where: { id: sessionId }, select: { status: true, classId: true, date: true, class: { select: { teacherId: true, code: true } } } });
    const byTeacher = !can(user.role, "class.manage");
    if (byTeacher) {
      if (user.role !== "TEACHER" || was.class.teacherId !== user.id) throw new UserError("Bạn chỉ cho nghỉ được buổi của lớp mình dạy.");
      if (was.date < toDate(todayVN())) throw new UserError("Buổi này đã diễn ra, nhờ quản lý xử lý nếu cần.");
    }
    const reason0 = req(f, "cancelReason", "lý do nghỉ");
    const reason = byTeacher && !reason0.startsWith("GV báo nghỉ") ? `GV báo nghỉ: ${reason0}`.slice(0, 200) : reason0;
    if (reason0.length > 200) throw new UserError(`Lý do nghỉ tối đa 200 ký tự (đang có ${reason0.length}).`, "cancelReason");
    if (byTeacher && was.status === "CANCELLED") throw new UserError("Buổi này đã cho nghỉ. Nhờ quản lý nếu cần sửa lý do.");
    if (was.status === "CANCELLED") {
      await db.session.update({ where: { id: sessionId }, data: { cancelReason: reason } });
      await audit(user.id, "cancel-reason", "Session", sessionId, { reason });
      return "Đã sửa lý do nghỉ.";
    }
    const n = await db.attendance.count({ where: { sessionId } });
    if (n && !f.get("confirmClear")) throw new UserError("Buổi này đã có điểm danh. Tích ô xác nhận để xóa điểm danh và cho nghỉ.");
    const fit = await db.$transaction(async (tx) => {
      await tx.attendance.deleteMany({ where: { sessionId } });
      await tx.session.update({ where: { id: sessionId }, data: { status: "CANCELLED", cancelReason: reason } });
      return refitClassEnd(tx, was.classId);
    });
    await audit(user.id, byTeacher ? "teacher-cancel" : "cancel", "Session", sessionId, { reason, class: was.class.code, date: toDay(was.date), endDate: fit?.end });
    const warn = fit?.clashes.length ? ` CẢNH BÁO: buổi tự thêm bị trùng – ${fit.clashes.join("; ")}. Hãy đổi giờ hoặc phòng.` : "";
    return `Đã cho nghỉ buổi học.${fit && fit.end !== fit.old ? ` Lớp tự thêm buổi để đủ số buổi, kết thúc ${fmtDate(fit.end)}.` : ""}${warn}`;
  }, PATHS);
}

export async function restoreSession(sessionId: string, _: ActionResult) {
  return run(async () => {
    const user = await requirePermission("class.manage");
    const fit = await db.$transaction(async (tx) => {
      const s = await tx.session.update({ where: { id: sessionId }, data: { status: "SCHEDULED", cancelReason: null } });
      return refitClassEnd(tx, s.classId);
    });
    await audit(user.id, "restore", "Session", sessionId, { endDate: fit?.end });
    return `Đã khôi phục buổi học.${fit && fit.end !== fit.old ? ` Bỏ buổi đã tự thêm, lớp kết thúc ${fmtDate(fit.end)}.` : ""}`;
  }, PATHS);
}

/** Thêm buổi học bù hoặc buổi học thêm (thi thử, ôn tập…). */
export async function addSession(classIdArg: string | null, _: ActionResult, f: FormData) {
  return run(async () => {
    const user = await requirePermission("class.manage");
    const classId = classIdArg || req(f, "classId", "lớp");
    const date = day(f, "date", "ngày học");
    const startTime = time(f, "startTime", "bắt đầu");
    const endTime = time(f, "endTime", "kết thúc");
    if (endTime <= startTime) throw new UserError("Giờ kết thúc phải sau giờ bắt đầu.", "endTime");
    const source = str(f, "source") === "MANUAL" ? "MANUAL" : "MAKEUP";
    const clash = await db.session.findFirst({ where: { classId, date: toDate(date), startTime } });
    if (clash) throw new UserError("Lớp đã có buổi học vào giờ này.");
    // Không cho buổi bù / buổi thêm trùng phòng hoặc giáo viên với lớp khác cùng ngày, giờ giao nhau.
    const cls = await db.class.findUniqueOrThrow({ where: { id: classId }, select: { code: true, roomId: true, teacherId: true, room: { select: { name: true } }, teacher: { select: { fullName: true } } } });
    const mine = { id: "new", classId, classCode: cls.code, date, startTime, endTime, roomId: cls.roomId, roomName: cls.room?.name, teacherId: cls.teacherId, teacherName: cls.teacher?.fullName };
    const hit = findClashes([mine], await loadClashItems(db, date, date)).get("new");
    if (hit) throw new UserError(`Không lưu được: ${hit.join("; ")} ngày ${fmtDate(date)}. Hãy chọn giờ khác.`, "startTime");
    const s = await db.session.create({ data: { classId, date: toDate(date), startTime, endTime, source, taughtContent: opt(f, "taughtContent") } });
    await audit(user.id, "create", "Session", s.id, { source });
    return source === "MAKEUP" ? "Đã thêm buổi học bù." : "Đã thêm buổi học.";
  }, PATHS);
}

/** Xóa buổi học bù / buổi thêm chưa điểm danh. */
export async function deleteSession(sessionId: string, _: ActionResult) {
  return run(async () => {
    const user = await requirePermission("class.manage");
    const s = await db.session.findUniqueOrThrow({ where: { id: sessionId }, include: { _count: { select: { attendance: true } } } });
    if (s.source === "SCHEDULE") throw new UserError("Buổi theo lịch cố định không xóa được, hãy dùng “Cho nghỉ”.");
    if (s._count.attendance) throw new UserError("Buổi đã có điểm danh nên không xóa được.");
    await db.session.delete({ where: { id: sessionId } });
    await audit(user.id, "delete", "Session", sessionId);
  }, PATHS);
}
