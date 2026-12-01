"use server";

import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { readXlsx } from "@/lib/xlsx-read";
import { checkWaitRows, readWaitSheet, type CheckedRow, type WaitCtx, type WaitRow } from "@/lib/leads/wait-import";
import { SALE_OWN_SOURCE } from "@/lib/leads/constants";
import { parseDay } from "@/lib/leads/parse";
import { todayVN, toDate } from "@/lib/dates";
import type { ActionResult } from "@/components/ui/modal";
import { audit, run, UserError } from "./util";

const MAX_ROWS = 300;

export type OwnPreview = { ok: false; error: string } | { ok: true; fileName: string; rows: CheckedRow[]; courses: { code: string; name: string }[] };

async function loadCtx(): Promise<WaitCtx> {
  const [courses, leads, students] = await Promise.all([
    db.course.findMany({ where: { active: true }, orderBy: [{ program: { order: "asc" } }, { order: "asc" }], select: { id: true, code: true, name: true, listedPrice: true } }),
    db.lead.findMany({ select: { code: true, studentPhone: true, parentPhone: true, assignedTo: { select: { fullName: true, shortName: true } } } }),
    db.student.findMany({ select: { code: true, fullName: true, phone: true, parentPhone: true } }),
  ]);
  const phones = new Map<string, { code: string; sale: string | null }>();
  for (const l of leads) for (const p of [l.studentPhone, l.parentPhone]) if (p && !phones.has(p)) phones.set(p, { code: l.code, sale: l.assignedTo ? l.assignedTo.shortName ?? l.assignedTo.fullName : null });
  const stu = new Map<string, { code: string; name: string }>();
  for (const s of students) for (const p of [s.phone, s.parentPhone]) if (p && !stu.has(p)) stu.set(p, { code: s.code, name: s.fullName });
  return { courses, phones, students: stu };
}

const parseRows = (json: string): WaitRow[] => {
  let v: unknown;
  try { v = JSON.parse(json); } catch { throw new UserError("Dữ liệu xem trước bị lỗi, hãy chọn lại file."); }
  if (!Array.isArray(v) || v.length === 0) throw new UserError("Không có dòng nào để nhập.");
  if (v.length > MAX_ROWS) throw new UserError(`Mỗi lần nhập tối đa ${MAX_ROWS} dòng.`);
  const t = (x: unknown) => (typeof x === "string" ? x : "");
  return v.map((r: Record<string, unknown>, i) => ({
    id: i + 1, studentName: t(r.studentName), birthDate: t(r.birthDate), gender: t(r.gender), school: t(r.school), studentPhone: t(r.studentPhone), parentName: t(r.parentName),
    parentRelation: t(r.parentRelation), parentPhone: t(r.parentPhone), course: t(r.course), fee: t(r.fee), preferredTime: t(r.preferredTime), note: t(r.note), force: r.force === true,
  }));
};

/** Bước 1: đọc file, tự chuẩn hóa và kiểm tra; chưa ghi gì. */
export async function previewOwnImport(f: FormData): Promise<OwnPreview> {
  try {
    await requirePermission("lead.work");
    const file = f.get("file");
    if (!(file instanceof File) || file.size === 0) return { ok: false, error: "Chọn file Excel (.xlsx)." };
    if (!/\.xlsx$/i.test(file.name)) return { ok: false, error: "Chỉ nhận file .xlsx. File .xls/.csv hãy mở bằng Excel rồi lưu lại dạng .xlsx." };
    if (file.size > 5 * 1024 * 1024) return { ok: false, error: "File tối đa 5 MB." };
    let sheets;
    try { sheets = readXlsx(new Uint8Array(await file.arrayBuffer())); } catch (e) { return { ok: false, error: e instanceof Error ? e.message : "Không đọc được file." }; }
    let parsed: ReturnType<typeof readWaitSheet> = { rows: [], error: "File không có sheet nào." };
    for (const s of sheets) { const p = readWaitSheet(s.rows); if (p.rows.length) { parsed = p; break; } parsed = p; }
    if (parsed.error) return { ok: false, error: parsed.error };
    if (parsed.rows.length > MAX_ROWS) return { ok: false, error: `File có ${parsed.rows.length} dòng, mỗi lần nhập tối đa ${MAX_ROWS}. Hãy tách file.` };
    const ctx = await loadCtx();
    return { ok: true, fileName: file.name, rows: checkWaitRows(parsed.rows, ctx), courses: ctx.courses.map((c) => ({ code: c.code, name: c.name })) };
  } catch (e) {
    if (e instanceof Error && e.message.includes("không có quyền")) return { ok: false, error: e.message };
    console.error(e);
    return { ok: false, error: "Không đọc được file, hãy thử lại." };
  }
}

/** Kiểm tra lại các dòng người dùng vừa sửa trên màn xem trước. */
export async function checkOwnRows(json: string): Promise<{ ok: true; rows: CheckedRow[] } | { ok: false; error: string }> {
  try {
    await requirePermission("lead.work");
    return { ok: true, rows: checkWaitRows(parseRows(json), await loadCtx()) };
  } catch (e) {
    return { ok: false, error: e instanceof UserError || e instanceof Error ? e.message : "Không kiểm tra được." };
  }
}

/** Bước 2: nhập thật. Sale chăm sóc mặc định là người nhập (admin chọn sale). Mỗi lần nhập ghi thành một đợt để truy vết. */
export async function importOwnRows(_: ActionResult, f: FormData) {
  return run(async () => {
    const user = await requirePermission("lead.work");
    const manage = can(user.role, "lead.manage");
    let saleId = user.id;
    if (manage) {
      saleId = String(f.get("saleId") ?? "");
      if (!(await db.user.findFirst({ where: { id: saleId, role: "SALE", active: true } }))) throw new UserError("Chọn sale phụ trách các học viên này.", "saleId");
    }
    const sale = await db.user.findUniqueOrThrow({ where: { id: saleId } });
    const checked = checkWaitRows(parseRows(String(f.get("rows") ?? "")), await loadCtx());
    const bad = checked.findIndex((c) => c.errors.length);
    if (bad >= 0) throw new UserError(`Dòng ${bad + 1} còn lỗi: ${checked[bad].errors[0].msg} Sửa hoặc xóa dòng đó rồi nhập lại.`);
    const last = await db.lead.findFirst({ where: { code: { startsWith: "HS" } }, orderBy: { code: "desc" }, select: { code: true } });
    const base = last ? Number(last.code.slice(2)) : 0;
    const today = todayVN();
    const fileName = String(f.get("fileName") ?? "").slice(0, 120) || "file Excel";
    const name = sale.shortName ?? sale.fullName;
    await db.$transaction(async (tx) => {
      const batch = await tx.leadImportBatch.create({ data: { source: `${SALE_OWN_SOURCE}: ${name} nhập Excel`, fileName, importedById: user.id, rowCount: checked.length, note: "Học viên chờ lớp do sale tự nhập" } });
      for (const [i, c] of checked.entries()) {
        const r = c.row;
        const lead = await tx.lead.create({
          data: {
            code: `HS${String(base + i + 1).padStart(4, "0")}`, seq: i + 1, batchId: batch.id, receivedAt: toDate(today), studentName: r.studentName,
            birthDate: parseDay(r.birthDate) ? toDate(parseDay(r.birthDate)!) : null, gender: r.gender || null, school: r.school || null,
            studentPhone: r.studentPhone || null, parentName: r.parentName || null, parentRelation: r.parentRelation || null, parentPhone: r.parentPhone || null,
            interestText: r.course, source: SALE_OWN_SOURCE, assignedToId: saleId, assignedAt: new Date(), status: "REGISTERED", note: r.note || null, createdById: user.id,
          },
        });
        await tx.waitlistEntry.create({ data: { leadId: lead.id, courseId: c.courseId!, saleId, addedAt: toDate(today), preferredTime: r.preferredTime || null, fee: c.feeNum ?? 0, note: r.note || null } });
      }
    });
    await audit(user.id, "import-own", "LeadImportBatch", undefined, { sale: saleId, rows: checked.length, file: fileName });
    return `Đã nhập ${checked.length} học viên vào danh sách chờ lớp, sale chăm sóc: ${name}.`;
  }, ["/tuyen-sinh", "/tuyen-sinh/da-chot", "/tuyen-sinh/si-so"]);
}
