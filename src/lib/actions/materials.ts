"use server";

import { unlink } from "node:fs/promises";
import path from "node:path";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";
import { UPLOAD_DIR } from "@/lib/uploads";
import type { ActionResult } from "@/components/ui/modal";
import { audit, run, str, UserError } from "./util";

const PATHS = ["/lop-hoc"];

/** Gắn link giáo trình / tài liệu cho khóa học (không tải file lên nữa). */
export async function addMaterial(courseId: string, _: ActionResult, f: FormData) {
  return run(async () => {
    const me = await requirePermission("class.manage");
    const url = str(f, "url");
    if (!url) throw new UserError("Dán link tài liệu (Google Drive, website…).", "url");
    if (url.length > 500 || !/^https?:\/\/\S+$/i.test(url)) throw new UserError("Link phải bắt đầu bằng http:// hoặc https:// và không có dấu cách.", "url");
    const title = str(f, "title");
    if (title.length > 120) throw new UserError("Tên tài liệu tối đa 120 ký tự.", "title");
    const m = await db.courseMaterial.create({ data: { courseId, title: title || url, url } });
    await audit(me.id, "create", "CourseMaterial", m.id, { url });
    return "Đã gắn link tài liệu.";
  }, PATHS);
}

export async function deleteMaterial(id: string, _: ActionResult) {
  return run(async () => {
    const me = await requirePermission("class.manage");
    const m = await db.courseMaterial.delete({ where: { id } });
    // File tải lên từ trước (nếu có) thì xóa khỏi ổ đĩa.
    if (m.filePath) await unlink(path.join(UPLOAD_DIR, m.filePath)).catch(() => {});
    await audit(me.id, "delete", "CourseMaterial", id, { title: m.title });
    return "Đã xóa tài liệu.";
  }, PATHS);
}