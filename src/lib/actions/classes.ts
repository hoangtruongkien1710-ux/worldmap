"use server";

import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";
import { planSessions, type ScheduleRule } from "@/lib/schedule/generate";
import { refitClassEnd, syncClassSessions } from "@/lib/schedule/sync";
import { cancelHolidaySessions, HOLIDAY_KEY, HOLIDAY_REASON, parseHolidays } from "@/lib/schedule/holidays";
import { addDays, todayVN, toDate, toDay, WEEKDAY_LONG } from "@/lib/dates";
import type { ActionResult } from "@/components/ui/modal";
import { nextClassCode } from "@/lib/codes";
import { audit, day, int, opt, req, run, str, UserError } from "./util";

type Rule = { weekday: number; startTime: string; endTime: string };

function readRules(f: FormData): Rule[] {
  const rules: Rule[] = [];
  for (let wd = 0; wd < 7; wd++) {
    if (!f.get(`wd${wd}`)) continue;
    const startTime = str(f, `s${wd}`);
    const endTime = str(f, `e${wd}`);
    if (!/^\d{2}:\d{2}$/.test(startTime) || !/^\d{2}:\d{2}$/.test(endTime) || endTime <= startTime) {
      throw new UserError(`Giờ học ${WEEKDAY_LONG[wd]} chưa hợp lệ: giờ kết thúc phải sau giờ bắt đầu.`, `e${wd}`);
    }
    rules.push({ weekday: wd, startTime, endTime });
  }
  if (rules.length === 0) throw new UserError("Chọn ít nhất một buổi học trong tuần.");
  return rules;
}

async function readClass(f: FormData) {
  const courseId = req(f, "courseId", "khóa học");
  const course = await db.course.findUnique({ where: { id: courseId }, include: { program: true } });
  if (!course) throw new UserError("Khóa học đã chọn không còn. Tải lại trang rồi chọn lại.", "courseId");
  const startDate = day(f, "startDate", "ngày khai giảng");
  const perSession = course.priceUnit === "SESSION";
  const name = opt(f, "name");
  if (name && name.length > 100) throw new UserError("Tên lớp tối đa 100 ký tự.", "name");
  const totalSessions = perSession ? null : int(f, "totalSessions");
  if (totalSessions !== null && (totalSessions < 1 || totalSessions > 300)) throw new UserError("Số buổi của khóa phải từ 1 đến 300.", "totalSessions");
  const maxStudents = int(f, "maxStudents");
  if (maxStudents !== null && (maxStudents < 1 || maxStudents > 200)) throw new UserError("Sĩ số tối đa phải từ 1 đến 200.", "maxStudents");
  const unitPrice = int(f, "unitPrice");
  if (unitPrice !== null && unitPrice <= 0) throw new UserError("Học phí phải lớn hơn 0 (bỏ trống = giá niêm yết).", "unitPrice");
  const teacherId = opt(f, "teacherId");
  if (teacherId && !(await db.user.count({ where: { id: teacherId } }))) throw new UserError("Giáo viên đã chọn không còn. Tải lại trang.", "teacherId");
  const roomId = int(f, "roomId");
  if (roomId !== null && !(await db.room.count({ where: { id: roomId } }))) throw new UserError("Phòng đã chọn không còn. Tải lại trang.", "roomId");
  return {
    name, // để trống = tự đặt theo khóa + mã lớp
    courseName: course.name, courseCode: course.code,
    courseId,
    teacherId,
    roomId,
    color: str(f, "color") || course.program.color,
    startDate,
    totalSessions,
    maxStudents,
    unitPrice: unitPrice ?? course.listedPrice,
    feeMode: perSession ? ("PER_SESSION" as const) : ("COURSE" as const),
  };
}

/** Ngày của buổi thứ `n` tính từ `from` theo lịch. */
function nthDate(rules: Rule[], from: string, n: number) {
  const r: ScheduleRule[] = rules.map((x) => ({ ...x, validFrom: from }));
  const planned = planSessions(r, { from, to: addDays(from, 1000) }, from);
  return planned[n - 1]?.date ?? null;
}

/**
 * Chặn trùng lịch với lớp khác đang mở, học cùng giai đoạn, cùng thứ, giờ giao nhau:
 * - cùng phòng → lỗi ở ô Phòng; - cùng giáo viên (mỗi giáo viên một lúc chỉ dạy 1 lớp) → lỗi ở ô Giáo viên.
 */
async function checkConflicts(c: { roomId: number | null; teacherId: string | null }, rules: Rule[], from: string, to: string | null, exceptClassId?: string) {
  const or = [...(c.roomId ? [{ roomId: c.roomId }] : []), ...(c.teacherId ? [{ teacherId: c.teacherId }] : [])];
  if (or.length === 0) return;
  const others = await db.class.findMany({
    where: { status: "OPEN", OR: or, ...(exceptClassId ? { id: { not: exceptClassId } } : {}) },
    select: { code: true, roomId: true, teacherId: true, startDate: true, endDate: true, room: { select: { name: true } }, teacher: { select: { fullName: true } }, schedules: { where: { validTo: null }, select: { weekday: true, startTime: true, endTime: true } } },
  });
  for (const o of others) {
    const oFrom = toDay(o.startDate), oTo = o.endDate ? toDay(o.endDate) : null;
    if ((to && oFrom > to) || (oTo && oTo < from)) continue; // hai lớp không học cùng giai đoạn
    for (const r of rules) {
      const s = o.schedules.find((x) => x.weekday === r.weekday && r.startTime < x.endTime && x.startTime < r.endTime);
      if (!s) continue;
      const when = `${WEEKDAY_LONG[r.weekday]} ${s.startTime}–${s.endTime}, trùng giờ ${r.startTime}–${r.endTime}`;
      if (c.teacherId && o.teacherId === c.teacherId) throw new UserError(`Giáo viên ${o.teacher?.fullName} đang dạy lớp ${o.code} vào ${when}. Mỗi giáo viên một lúc chỉ dạy 1 lớp: chọn giáo viên hoặc giờ khác.`, "teacherId");
      if (c.roomId && o.roomId === c.roomId) throw new UserError(`Phòng ${o.room?.name} đã có lớp ${o.code} học ${when}. Chọn phòng hoặc giờ khác.`, "roomId");
    }
  }
}

export async function createClass(_: ActionResult, f: FormData) {
  return run(async () => {
    const user = await requirePermission("class.manage");
    const { courseCode, courseName, name: typed, ...data0 } = await readClass(f);
    const typedCode = str(f, "code").toUpperCase().replace(/\s+/g, "-");
    const auto = await nextClassCode(db, courseCode, data0.startDate);
    if (typedCode && !/^[A-Z0-9-]{2,30}$/.test(typedCode)) throw new UserError("Mã lớp chỉ gồm chữ không dấu, số và dấu gạch (2–30 ký tự).", "code");
    const code = typedCode || auto.code;
    if (typedCode && (await db.class.count({ where: { code: typedCode } }))) throw new UserError(`Mã lớp ${typedCode} đã có. Chọn mã khác hoặc để trống để tự tạo.`, "code");
    // Tên mặc định chứa đúng mã lớp, để tên và mã luôn khớp nhau.
    const data = { ...data0, name: typed ?? `${courseName} – ${code}` };
    const rules = readRules(f);
    const branch = await db.branch.findFirstOrThrow();
    const endDate = data.totalSessions ? nthDate(rules, data.startDate, data.totalSessions) : null;
    await checkConflicts(data, rules, data.startDate, endDate);
    const today = todayVN();
    const cls = await db.class.create({
      data: {
        ...data, code, branchId: branch.id, startDate: toDate(data.startDate), endDate: endDate ? toDate(endDate) : null,
        status: endDate && endDate < today ? "ENDED" : "OPEN",
        schedules: { create: rules.map((r) => ({ ...r, validFrom: toDate(data.startDate) })) },
      },
    });
    const n = await syncClassSessions(db, cls.id, { from: data.startDate, to: endDate ?? addDays(today, 90) });
    // Có buổi rơi vào ngày nghỉ lễ: lùi ngày kết thúc cho đủ số buổi.
    const fit = await refitClassEnd(db, cls.id);
    const end = fit?.end ?? endDate;
    await audit(user.id, "create", "Class", cls.id, { code });
    return `Đã tạo lớp mã ${cls.code} (${cls.name}), sinh ${n} buổi học${end ? `, kết thúc ${end.split("-").reverse().join("/")}` : ""}${end && endDate && end !== endDate ? " (đã lùi vì có ngày nghỉ lễ)" : ""}.`;
  }, ["/lop-hoc", "/lich-hoc", "/"]);
}

export async function updateClass(classId: string, _: ActionResult, f: FormData) {
  return run(async () => {
    const user = await requirePermission("class.manage");
    const { courseCode: _cc, courseName: _cn, name: typedName, ...data0 } = await readClass(f);
    const rules = readRules(f);
    const today = todayVN();
    const cls = await db.class.findUniqueOrThrow({ where: { id: classId }, include: { schedules: { where: { validTo: null } } } });
    const data = { ...data0, name: typedName ?? cls.name };
    const hasAttendance = (await db.attendance.count({ where: { session: { classId } } })) > 0;
    const sameRules = cls.schedules.length === rules.length && rules.every((r) => cls.schedules.some((s) => s.weekday === r.weekday && s.startTime === r.startTime && s.endTime === r.endTime));
    const startChanged = toDay(cls.startDate) !== data.startDate;
    if (startChanged && hasAttendance) throw new UserError("Lớp đã có điểm danh nên không đổi được ngày khai giảng.");
    await checkConflicts(data, rules, data.startDate, data.totalSessions ? nthDate(rules, data.startDate, data.totalSessions) : null, classId);

    await db.$transaction(async (tx) => {
      // Từ ngày áp dụng lịch mới, xóa các buổi tự sinh chưa điểm danh để sinh lại.
      const effective = !hasAttendance ? data.startDate : today > data.startDate ? today : data.startDate;
      if (!sameRules || startChanged || cls.totalSessions !== data.totalSessions) {
        if (!sameRules || startChanged) {
          await tx.classSchedule.deleteMany({ where: { classId, validFrom: { gte: toDate(effective) } } });
          await tx.classSchedule.updateMany({ where: { classId, validTo: null }, data: { validTo: toDate(addDays(effective, -1)) } });
          await tx.classSchedule.createMany({ data: rules.map((r) => ({ ...r, classId, validFrom: toDate(effective) })) });
        }
        await tx.session.deleteMany({ where: { classId, source: "SCHEDULE", status: "SCHEDULED", date: { gte: toDate(effective) }, attendance: { none: {} } } });
      }
      let endDate: string | null = null;
      if (data.totalSessions) {
        const done = await tx.session.count({ where: { classId, status: "SCHEDULED", date: { lt: toDate(effective) } } });
        const remain = data.totalSessions - done;
        endDate = remain > 0 ? nthDate(rules, effective, remain) : addDays(effective, -1);
      }
      await tx.class.update({
        where: { id: classId },
        data: { ...data, startDate: toDate(data.startDate), endDate: endDate ? toDate(endDate) : null },
      });
      await syncClassSessions(tx, classId, { from: effective, to: endDate ?? addDays(today, 90) });
      // Buổi đã cho nghỉ không tính vào số buổi: kéo ngày kết thúc cho đủ.
      await refitClassEnd(tx, classId);
    });
    await audit(user.id, "update", "Class", classId);
    return "Đã lưu thay đổi của lớp.";
  }, ["/lop-hoc", "/lich-hoc", "/"]);
}

export async function setClassStatus(classId: string, status: "OPEN" | "ENDED", _: ActionResult) {
  return run(async () => {
    const user = await requirePermission("class.manage");
    await db.class.update({ where: { id: classId }, data: { status } });
    if (status === "ENDED") await db.enrollment.updateMany({ where: { classId, status: "ACTIVE" }, data: { status: "LEFT", leaveDate: toDate(todayVN()) } });
    await audit(user.id, status === "ENDED" ? "end" : "reopen", "Class", classId);
    return status === "ENDED" ? "Đã kết thúc lớp." : "Đã mở lại lớp.";
  }, ["/lop-hoc", "/lich-hoc", "/"]);
}

export async function deleteClass(classId: string, _: ActionResult) {
  const r = await run(async () => {
    const user = await requirePermission("class.manage");
    const [att, pays] = await Promise.all([
      db.attendance.count({ where: { session: { classId } } }),
      db.payment.count({ where: { classId, voidedAt: null } }),
    ]);
    if (att || pays) throw new UserError("Lớp đã có điểm danh hoặc đã thu học phí nên không xóa được. Hãy dùng “Kết thúc lớp”.");
    await db.$transaction([
      // Học viên chốt từ Tuyển sinh đã xếp vào lớp này quay lại danh sách chờ (không mồ côi "Lớp ·").
      db.waitlistEntry.updateMany({ where: { classId, status: "PLACED" }, data: { status: "WAITING", classId: null, enrollmentId: null, placedAt: null, placedById: null } }),
      db.enrollment.deleteMany({ where: { classId } }),
      db.class.delete({ where: { id: classId } }),
    ]);
    await audit(user.id, "delete", "Class", classId);
  }, ["/lop-hoc", "/lich-hoc", "/"]);
  if (r.ok) redirect("/lop-hoc");
  return r;
}

/** Lưu lịch nghỉ lễ / Tết rồi áp dụng cho mọi lớp đang mở: cho nghỉ buổi rơi vào ngày nghỉ, lùi ngày kết thúc cho đủ số buổi. */
export async function saveHolidays(_: ActionResult, f: FormData) {
  return run(async () => {
    const user = await requirePermission("settings.manage");
    const text = str(f, "holidays").trim();
    const { days, errors } = parseHolidays(text);
    if (errors.length) throw new UserError(errors.slice(0, 3).join(" "), "holidays");
    const holidays = new Map(days.map((h) => [h.date, h.name]));
    await db.setting.upsert({ where: { key: HOLIDAY_KEY }, update: { value: text }, create: { key: HOLIDAY_KEY, value: text } });
    const classes = await db.class.findMany({ where: { status: "OPEN" }, select: { id: true } });
    let off = 0, back = 0, moved = 0;
    for (const c of classes) {
      await db.$transaction(async (tx) => {
        // Ngày bỏ khỏi lịch nghỉ: khôi phục buổi đã tự cho nghỉ vì lễ.
        const old = await tx.session.findMany({ where: { classId: c.id, status: "CANCELLED", cancelReason: { startsWith: `${HOLIDAY_REASON}:` } }, select: { id: true, date: true } });
        const restore = old.filter((s) => !holidays.has(toDay(s.date))).map((s) => s.id);
        if (restore.length) back += (await tx.session.updateMany({ where: { id: { in: restore } }, data: { status: "SCHEDULED", cancelReason: null } })).count;
        off += await cancelHolidaySessions(tx, c.id, holidays);
        const fit = await refitClassEnd(tx, c.id);
        if (fit && fit.end !== fit.old) moved++;
      }, { timeout: 30_000 });
    }
    await audit(user.id, "update", "Setting", HOLIDAY_KEY, { days: days.length, off, back, moved });
    return `Đã lưu ${days.length} ngày nghỉ. Cho nghỉ ${off} buổi, khôi phục ${back} buổi, ${moved} lớp đổi ngày kết thúc.`;
  }, ["/cai-dat", "/lop-hoc", "/lich-hoc", "/"]);
}
