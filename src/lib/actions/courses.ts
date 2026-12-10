"use server";

import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";
import type { ActionResult } from "@/components/ui/modal";
import { nextCourseCode } from "@/lib/codes";
import { audit, int, opt, req, run, str, UserError } from "./util";

const PATHS = ["/lop-hoc", "/cai-dat", "/tuyen-sinh"];

function readCourse(f: FormData) {
  const listedPrice = int(f, "listedPrice", "học phí");
  if (!listedPrice || listedPrice <= 0) throw new UserError("Nhập học phí niêm yết.", "listedPrice");
  const hours = str(f, "sessionHours").replace(",", ".");
  const sessionHours = hours ? Number(hours) : null;
  if (sessionHours !== null && (!Number.isFinite(sessionHours) || sessionHours < 0.5 || sessionHours > 12 || hours.length > 4)) throw new UserError("Số giờ mỗi buổi phải từ 0,5 đến 12 (VD: 1.5).", "sessionHours");
  const name = req(f, "name", "tên khóa");
  if (name.length > 100) throw new UserError("Tên khóa tối đa 100 ký tự.", "name");
  const sessionsMin = int(f, "sessionsMin"), sessionsMax = int(f, "sessionsMax");
  if ((sessionsMin ?? 1) > 300 || (sessionsMax ?? 1) > 300) throw new UserError("Số buổi tối đa 300.", sessionsMin && sessionsMin > 300 ? "sessionsMin" : "sessionsMax");
  if (sessionsMin && sessionsMax && sessionsMin > sessionsMax) throw new UserError("Số buổi “từ” phải nhỏ hơn hoặc bằng “đến”.", "sessionsMax");
  const classSizeMin = int(f, "classSizeMin"), classSizeMax = int(f, "classSizeMax");
  if ((classSizeMin ?? 1) > 200 || (classSizeMax ?? 1) > 200) throw new UserError("Sĩ số tối đa 200.", classSizeMin && classSizeMin > 200 ? "classSizeMin" : "classSizeMax");
  if (classSizeMin && classSizeMax && classSizeMin > classSizeMax) throw new UserError("Sĩ số “từ” phải nhỏ hơn hoặc bằng “đến”.", "classSizeMax");
  const short = (k: string, max: number, label: string) => { const v = opt(f, k); if (v && v.length > max) throw new UserError(`${label} tối đa ${max} ký tự.`, k); return v; };
  return {
    programId: req(f, "programId", "chương trình"),
    name,
    level: short("level", 60, "Trình độ"),
    target: short("target", 60, "Mục tiêu"),
    description: short("description", 200, "Mô tả"),
    sessionsMin,
    sessionsMax,
    sessionsPerWeek: short("sessionsPerWeek", 10, "Buổi / tuần"),
    durationText: short("durationText", 30, "Thời lượng"),
    sessionHours,
    listedPrice,
    priceUnit: str(f, "priceUnit") === "SESSION" ? ("SESSION" as const) : ("COURSE" as const),
    classSizeMin,
    classSizeMax,
  };
}

export async function createCourse(_: ActionResult, f: FormData) {
  return run(async () => {
    const user = await requirePermission("class.manage");
    const data = readCourse(f);
    const code = str(f, "code").toUpperCase();
    if (code && !/^[A-Z0-9 -]{2,20}$/.test(code)) throw new UserError("Mã khóa chỉ gồm chữ không dấu, số, dấu cách, gạch (2–20 ký tự).", "code");
    const last = await db.course.findFirst({ where: { programId: data.programId }, orderBy: { order: "desc" } });
    const c = await db.course.create({ data: { ...data, code: code || (await nextCourseCode(db, data.programId)), order: (last?.order ?? 0) + 1 } });
    await audit(user.id, "create", "Course", c.id);
    return `Đã thêm khóa ${c.name}.`;
  }, PATHS);
}

export async function updateCourse(courseId: string, _: ActionResult, f: FormData) {
  return run(async () => {
    const user = await requirePermission("class.manage");
    await db.course.update({ where: { id: courseId }, data: readCourse(f) });
    await audit(user.id, "update", "Course", courseId);
    return "Đã lưu khóa học. Lớp đã mở giữ nguyên học phí cũ.";
  }, PATHS);
}

/** Xóa nếu chưa có lớp nào dùng, ngược lại chỉ ẩn khỏi danh sách. */
export async function deleteCourse(courseId: string, _: ActionResult) {
  return run(async () => {
    const user = await requirePermission("class.manage");
    const used = await db.class.count({ where: { courseId } });
    if (used) {
      await db.course.update({ where: { id: courseId }, data: { active: false } });
      await audit(user.id, "deactivate", "Course", courseId);
      return `Khóa đã có ${used} lớp nên được ẩn khỏi bảng giá thay vì xóa.`;
    }
    await db.course.delete({ where: { id: courseId } });
    await audit(user.id, "delete", "Course", courseId);
    return "Đã xóa khóa học.";
  }, PATHS);
}
