"use server";

import { ensureStudent } from "@/lib/leads/student";
import { attachEntryToClass, reduceEntryFee } from "@/lib/tuition/entry-payment";
import { proRataFee } from "@/lib/tuition/prorata";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { readXlsx } from "@/lib/xlsx-read";
import { norm } from "@/lib/accounting/payroll";
import { assignSeq, checkRanges, normPhone, parseLeads, type ParsedLead } from "@/lib/leads/parse";
import { LEAD_STATUS, SALE_OWN_SOURCE, type LeadStatusKey } from "@/lib/leads/constants";
import { fmtDate, todayVN, toDate, toDay } from "@/lib/dates";
import { weeklyOverlap, type WeeklyPlan } from "@/lib/schedule/clash";
import { feeWarning } from "@/lib/leads/fee";
import { matchPerson, type Person } from "@/lib/leads/dedupe";
import type { ActionResult } from "@/components/ui/modal";
import { audit, personName, day, int, opt, req, run, str, UserError } from "./util";

const PATHS = ["/tuyen-sinh", "/hoc-sinh", "/lop-hoc"];
const MAX_MB = 5;
type Me = Awaited<ReturnType<typeof requirePermission>>;

/* ---------------- Nhập Excel ---------------- */

export type LeadPreviewRow = Pick<ParsedLead, "line" | "studentName" | "parentName" | "studentPhone" | "parentPhone" | "interest" | "source" | "errors" | "warnings"> & {
  seq: number; saleName: string | null; saleMatched: string | null; dup: { code: string; sale: string | null } | { fileLine: number } | null; oldStudent: { code: string; name: string } | null;
};
export type LeadPreview =
  | { ok: false; error: string }
  | { ok: true; fileName: string; rows: LeadPreviewRow[]; warnings: string[]; blocking: number; dupCount: number };

async function nextLeadCode(count: number) {
  const last = await db.lead.findFirst({ where: { code: { startsWith: "HS" } }, orderBy: { code: "desc" }, select: { code: true } });
  const n = last ? Number(last.code.slice(2)) : 0;
  return Array.from({ length: count }, (_, i) => `HS${String(n + i + 1).padStart(4, "0")}`);
}

async function analyse(f: FormData) {
  const file = f.get("file");
  if (!(file instanceof File) || file.size === 0) throw new UserError("Chọn file Excel (.xlsx) data đăng ký.", "file");
  if (!/\.xlsx$/i.test(file.name)) throw new UserError("Chỉ nhận file .xlsx (Excel). File .xls/.csv hãy mở rồi lưu lại dạng .xlsx.", "file");
  if (file.size > MAX_MB * 1024 * 1024) throw new UserError(`File tối đa ${MAX_MB} MB.`, "file");
  let sheets;
  try { sheets = readXlsx(new Uint8Array(await file.arrayBuffer())); } catch (e) { throw new UserError(e instanceof Error ? e.message : "Không đọc được file Excel.", "file"); }
  // Lấy sheet đầu tiên có dòng tiêu đề hợp lệ (file mẫu có 3 trang).
  let parsed = { rows: [] as ParsedLead[], warnings: ["File không có sheet nào."] as string[] };
  for (const s of sheets) { const p = parseLeads(s.rows); if (p.rows.length || parsed.rows.length === 0) parsed = p; if (p.rows.length) break; }
  const [sales, leads, students] = await Promise.all([
    db.user.findMany({ where: { role: "SALE", active: true }, select: { id: true, fullName: true, shortName: true } }),
    db.lead.findMany({ select: { code: true, studentName: true, birthDate: true, studentPhone: true, parentPhone: true, assignedTo: { select: { fullName: true, shortName: true } } } }),
    db.student.findMany({ select: { code: true, fullName: true, phone: true, parentPhone: true } }),
  ]);
  const saleBy = new Map<string, (typeof sales)[number]>();
  for (const s of sales) { saleBy.set(norm(s.fullName), s); if (s.shortName) saleBy.set(norm(s.shortName), s); }
  const leadByCode = new Map(leads.map((l) => [l.code, l]));
  const known: Person[] = leads.map((l) => ({ ref: l.code, name: l.studentName, phones: [l.studentPhone, l.parentPhone].filter(Boolean) as string[], birth: l.birthDate ? toDay(l.birthDate) : null }));
  const inFile: Person[] = [];
  const studentByPhone = new Map<string, (typeof students)[number]>();
  for (const s of students) for (const p of [s.phone, s.parentPhone]) if (p && !studentByPhone.has(p)) studentByPhone.set(p, s);
  const seqs = assignSeq(parsed.rows);
  const rows = parsed.rows.map((r, i) => {
    const phones = [r.studentPhone, r.parentPhone].filter(Boolean) as string[];
    // Trùng = cùng tên VÀ cùng SĐT (anh em chung SĐT phụ huynh vẫn nhập, kèm ghi chú).
    const me = { name: r.studentName, phones, birth: r.birthDate };
    const old = matchPerson(me, known);
    const file = old.dup ? { dup: null, shared: null } : matchPerson(me, inFile);
    let dup: LeadPreviewRow["dup"] = null;
    if (old.dup) { const l = leadByCode.get(old.dup.ref)!; dup = { code: l.code, sale: l.assignedTo ? l.assignedTo.shortName ?? l.assignedTo.fullName : null }; }
    else if (file.dup) dup = { fileLine: Number(file.dup.ref) };
    const shared = old.shared ?? file.shared;
    if (r.studentName) inFile.push({ ref: String(r.line), ...me });
    const st = phones.map((p) => studentByPhone.get(p)).find(Boolean);
    const sale = r.saleName ? saleBy.get(norm(r.saleName)) ?? null : null;
    const warnings = [...r.warnings];
    const sharedNote = !dup && shared ? `Chung SĐT với ${/^\d+$/.test(shared.ref) ? `dòng ${shared.ref}` : shared.ref} (${shared.name}).` : null;
    if (sharedNote) warnings.push(sharedNote);
    if (r.saleName && !sale) warnings.push(`Sale “${r.saleName}” chưa có tài khoản, để chưa phân công.`);
    return { r: { ...r, warnings }, seq: seqs[i], sale, dup, sharedNote, oldStudent: st ? { code: st.code, name: st.fullName } : null };
  });
  return { parsed, rows, file };
}

/** Bước 1: xem trước, chưa ghi gì vào dữ liệu. */
export async function previewLeadImport(f: FormData): Promise<LeadPreview> {
  try {
    await requirePermission("lead.manage");
    const a = await analyse(f);
    const rows: LeadPreviewRow[] = a.rows.map(({ r, seq, sale, dup, oldStudent }) => ({
      line: r.line, seq, studentName: r.studentName, parentName: r.parentName, studentPhone: r.studentPhone, parentPhone: r.parentPhone, interest: r.interest, source: r.source,
      errors: r.errors, warnings: r.warnings, saleName: r.saleName, saleMatched: sale ? sale.shortName ?? sale.fullName : null, dup, oldStudent,
    }));
    const blocking = rows.reduce((s, r) => s + r.errors.length, 0) + (rows.length === 0 ? 1 : 0);
    return { ok: true, fileName: a.file.name, rows, warnings: a.parsed.warnings, blocking, dupCount: rows.filter((r) => r.dup).length };
  } catch (e) {
    if (e instanceof UserError) return { ok: false, error: e.message };
    if (e instanceof Error && e.message.includes("không có quyền")) return { ok: false, error: e.message };
    console.error(e);
    return { ok: false, error: "Không đọc được file, hãy thử lại." };
  }
}

/** Bước 2: nhập thật. Ghi nguồn data, thời gian và tài khoản nhập. */
export async function importLeads(_: ActionResult, f: FormData) {
  return run(async () => {
    const user = await requirePermission("lead.manage");
    const source = req(f, "source", "nguồn data của đợt này (VD: Form Facebook tháng 12)");
    if (source.length > 80) throw new UserError("Nguồn data tối đa 80 ký tự.", "source");
    const a = await analyse(f);
    if (a.rows.length === 0) throw new UserError("File không có dòng học viên nào.", "file");
    const bad = a.rows.filter((x) => x.r.errors.length);
    if (bad.length && f.get("skipBad") !== "1") throw new UserError(`Dòng ${bad[0].r.line}: ${bad[0].r.errors[0]} Sửa file, hoặc tick “Bỏ qua dòng lỗi”.`, "file");
    const includeDup = f.get("includeDup") === "1";
    const keep = a.rows.filter((x) => !x.r.errors.length && (includeDup || !x.dup));
    if (keep.length === 0) throw new UserError(bad.length ? "Không còn dòng hợp lệ nào để nhập." : "Mọi dòng đều trùng với hồ sơ đã có. Tick “Vẫn nhập các dòng trùng” nếu muốn nhập.");
    const codes = await nextLeadCode(keep.length);
    const today = todayVN();
    const batch = await db.$transaction(async (tx) => {
      const b = await tx.leadImportBatch.create({ data: { source, fileName: a.file.name, importedById: user.id, rowCount: keep.length, skippedDup: a.rows.length - keep.length - bad.length, note: opt(f, "note") } });
      for (const [i, x] of keep.entries()) {
        const r = x.r;
        await tx.lead.create({
          data: {
            code: codes[i], seq: x.seq, batchId: b.id, receivedAt: toDate(r.receivedAt ?? today), studentName: r.studentName, birthDate: r.birthDate ? toDate(r.birthDate) : null,
            gender: r.gender, address: r.address, school: r.school, studentPhone: r.studentPhone, parentName: r.parentName, parentRelation: r.parentRelation, parentPhone: r.parentPhone,
            interestText: r.interest, source: r.source ?? "Khác", assignedToId: x.sale?.id ?? null, assignedAt: x.sale ? new Date() : null, status: r.status ?? "NEW",
            need: r.need, nextAction: r.nextAction, note: [r.note, x.sharedNote].filter(Boolean).join(" ").slice(0, 1000) || null, createdById: user.id,
          },
        });
      }
      return b;
    });
    await audit(user.id, "import", "LeadImportBatch", batch.id, { source, file: a.file.name, rows: keep.length });
    const dupSkipped = a.rows.length - keep.length - bad.length;
    const skipped = [bad.length ? `${bad.length} dòng lỗi` : "", dupSkipped > 0 ? `${dupSkipped} dòng trùng` : ""].filter(Boolean).join(", ");
    return `Đã nhập ${keep.length} hồ sơ vào đợt “${source}”${skipped ? ` (bỏ qua ${skipped})` : ""}.`;
  }, PATHS);
}

/* ---------------- Chia data theo dải STT ---------------- */

export async function assignRanges(batchId: string, _: ActionResult, f: FormData) {
  return run(async () => {
    const user = await requirePermission("lead.manage");
    const froms = f.getAll("from").map(String), tos = f.getAll("to").map(String), sales = f.getAll("sale").map(String);
    const ranges = froms.map((a, i) => ({ from: Number(a), to: Number(tos[i]), saleId: sales[i] })).filter((r, i) => froms[i] !== "" || tos[i] !== "" || sales[i] !== "");
    if (ranges.length === 0) throw new UserError("Nhập ít nhất một dải số thứ tự.");
    if (ranges.some((r) => !r.saleId)) throw new UserError("Chọn sale cho mọi dải.");
    const max = (await db.lead.aggregate({ where: { batchId }, _max: { seq: true } }))._max.seq ?? 0;
    const errs = checkRanges(ranges, max);
    if (errs.length) throw new UserError(errs[0]);
    const valid = await db.user.findMany({ where: { id: { in: ranges.map((r) => r.saleId) }, role: "SALE", active: true }, select: { id: true } });
    if (valid.length !== new Set(ranges.map((r) => r.saleId)).size) throw new UserError("Có sale không hợp lệ hoặc đã bị khóa.");
    const overwrite = f.get("overwrite") === "1";
    let n = 0;
    await db.$transaction(async (tx) => {
      for (const r of ranges) {
        const res = await tx.lead.updateMany({
          where: { batchId, seq: { gte: r.from, lte: r.to }, ...(overwrite ? {} : { assignedToId: null }) },
          data: { assignedToId: r.saleId, assignedAt: new Date() },
        });
        n += res.count;
      }
    });
    await audit(user.id, "assign-ranges", "LeadImportBatch", batchId, { ranges, overwrite, updated: n });
    return `Đã chia ${n} hồ sơ cho ${valid.length} sale.`;
  }, PATHS);
}

/* ---------------- Làm việc với hồ sơ ---------------- */

async function loadLead(user: Me, leadId: string, mustOwn = true) {
  const lead = await db.lead.findUniqueOrThrow({ where: { id: leadId }, include: { waitlist: true } });
  if (mustOwn && !can(user.role, "lead.manage") && lead.assignedToId !== user.id) throw new UserError("Hồ sơ này của sale khác, bạn chỉ xem được. Nhờ admin đổi sale phụ trách nếu cần.");
  return lead;
}

const isStatus = (s: string): s is LeadStatusKey => (LEAD_STATUS as readonly string[]).includes(s);

/** Đổi trạng thái ngay trên bảng (không gồm “Đã đăng ký”: phải qua Chốt khóa). */
export async function setLeadStatus(leadId: string, status: string): Promise<ActionResult> {
  return run(async () => {
    const user = await requirePermission("lead.work");
    const lead = await loadLead(user, leadId);
    if (!isStatus(status)) throw new UserError("Trạng thái không hợp lệ.");
    if (status === "REGISTERED" && lead.status !== "REGISTERED") throw new UserError("Để chuyển sang “Đã đăng ký”, hãy bấm Chốt khóa và chọn khóa học.");
    const cancelled = await leaveRegistered(lead, status);
    await db.lead.update({ where: { id: leadId }, data: { status } });
    await audit(user.id, "status", "Lead", leadId, { from: lead.status, to: status });
    if (cancelled) return `Đã đổi trạng thái, hủy ${cancelled} khóa đang chờ lớp.`;
  }, PATHS);
}

/** Hồ sơ đã đăng ký đổi sang trạng thái khác: chặn nếu đã vào lớp; các khóa đang chờ lớp tự hủy chờ. Trả số khóa đã hủy. */
async function leaveRegistered(lead: { id: string; status: string; waitlist: { id: string; status: string }[] }, to: string) {
  if (lead.status !== "REGISTERED" || to === "REGISTERED") return 0;
  if (lead.waitlist.some((w) => w.status === "PLACED")) throw new UserError("Học sinh đã được xếp vào lớp. Hãy cho nghỉ học ở lớp trước khi đổi trạng thái khác “Đã đăng ký”.", "status");
  const waiting = lead.waitlist.filter((w) => w.status === "WAITING").map((w) => w.id);
  if (waiting.length) await db.waitlistEntry.updateMany({ where: { id: { in: waiting } }, data: { status: "CANCELLED", cancelReason: "Đổi trạng thái sau trao đổi" } });
  return waiting.length;
}

export async function logContact(leadId: string, _: ActionResult, f: FormData) {
  return run(async () => {
    const user = await requirePermission("lead.work");
    const lead = await loadLead(user, leadId);
    const content = req(f, "content", "nội dung trao đổi");
    if (content.length > 500) throw new UserError("Nội dung tối đa 500 ký tự.", "content");
    const next = str(f, "nextActionDate");
    if (next && !/^\d{4}-\d{2}-\d{2}$/.test(next)) throw new UserError("Ngày hẹn không hợp lệ.", "nextActionDate");
    if (next && next < todayVN()) throw new UserError("Ngày hẹn làm tiếp không được ở quá khứ.", "nextActionDate");
    const status = str(f, "status");
    if (status && !isStatus(status)) throw new UserError("Trạng thái không hợp lệ.", "status");
    if (status === "REGISTERED" && lead.status !== "REGISTERED") throw new UserError("Muốn “Đã đăng ký” hãy dùng nút Chốt khóa.", "status");
    const cancelled = status ? await leaveRegistered(lead, status) : 0;
    await db.$transaction([
      db.leadContact.create({ data: { leadId, at: new Date(), userId: user.id, channel: str(f, "channel") || "Điện thoại", content, result: opt(f, "result") } }),
      db.lead.update({
        where: { id: leadId },
        data: {
          nextAction: opt(f, "nextAction"), nextActionDate: next ? toDate(next) : null,
          ...(status && status !== lead.status ? { status: status as LeadStatusKey } : {}),
          ...(lead.status === "NEW" && !status ? { status: "CONSULTED" } : {}),
        },
      }),
    ]);
    return cancelled ? `Đã ghi trao đổi, đổi trạng thái và hủy ${cancelled} khóa đang chờ lớp.` : "Đã ghi trao đổi.";
  }, PATHS);
}

function readLeadFields(f: FormData) {
  const name = personName(f, "studentName", "Họ tên học sinh", true);
  const phone = (k: string) => { const v = opt(f, k); if (!v) return null; const p = normPhone(v); if (!p) throw new UserError("SĐT phải có 10–11 chữ số, bắt đầu bằng 0.", k); return p; };
  return {
    studentName: name, studentPhone: phone("studentPhone"), parentName: personName(f, "parentName", "Họ tên phụ huynh"), parentRelation: opt(f, "parentRelation"), parentPhone: phone("parentPhone"),
    school: opt(f, "school"), address: opt(f, "address"), gender: opt(f, "gender"), interestText: opt(f, "interestText"), note: opt(f, "note"),
  };
}

export async function updateLead(leadId: string, _: ActionResult, f: FormData) {
  return run(async () => {
    const user = await requirePermission("lead.work");
    await loadLead(user, leadId);
    const birth = str(f, "birthDate");
    await db.lead.update({ where: { id: leadId }, data: { ...readLeadFields(f), birthDate: /^\d{4}-\d{2}-\d{2}$/.test(birth) ? toDate(birth) : null } });
    await audit(user.id, "update", "Lead", leadId);
    return "Đã lưu hồ sơ.";
  }, PATHS);
}

/** Admin đổi sale phụ trách (hồ sơ đã chia nhầm hoặc sale nghỉ). Sale đã chốt khóa vẫn giữ công ghi nhận ở danh sách chờ. */
export async function reassignLead(leadId: string, _: ActionResult, f: FormData) {
  return run(async () => {
    const user = await requirePermission("lead.manage");
    const saleId = str(f, "saleId");
    const sale = saleId ? await db.user.findFirst({ where: { id: saleId, role: "SALE", active: true } }) : null;
    if (saleId && !sale) throw new UserError("Chọn sale hợp lệ.", "saleId");
    const lead = await db.lead.findUniqueOrThrow({ where: { id: leadId } });
    await db.lead.update({ where: { id: leadId }, data: { assignedToId: sale?.id ?? null, assignedAt: sale ? new Date() : null } });
    await audit(user.id, "reassign", "Lead", leadId, { from: lead.assignedToId, to: sale?.id ?? null });
    return sale ? `Đã giao hồ sơ cho ${sale.shortName ?? sale.fullName}.` : "Đã bỏ phân công.";
  }, PATHS);
}

/** Giao nhiều hồ sơ đã tick cho một sale. */
export async function assignLeads(_: ActionResult, f: FormData) {
  return run(async () => {
    const user = await requirePermission("lead.manage");
    const ids = f.getAll("leadIds").map(String).filter(Boolean);
    if (ids.length === 0) throw new UserError("Tick chọn ít nhất một hồ sơ.");
    const saleId = req(f, "saleId", "sale");
    const sale = await db.user.findFirst({ where: { id: saleId, role: "SALE", active: true } });
    if (!sale) throw new UserError("Chọn sale hợp lệ.", "saleId");
    const r = await db.lead.updateMany({ where: { id: { in: ids } }, data: { assignedToId: sale.id, assignedAt: new Date() } });
    await audit(user.id, "assign", "Lead", undefined, { ids, to: sale.id });
    return `Đã giao ${r.count} hồ sơ cho ${sale.shortName ?? sale.fullName}.`;
  }, PATHS);
}

/* ---------------- Chốt khóa, chờ lớp ---------------- */

async function addWaitlist(leadId: string, saleId: string, f: FormData) {
  const courseId = req(f, "courseId", "khóa học");
  const course = await db.course.findUnique({ where: { id: courseId } });
  if (!course) throw new UserError("Chọn khóa học.", "courseId");
  const dup = await db.waitlistEntry.findFirst({ where: { leadId, courseId, status: { not: "CANCELLED" } } });
  if (dup) throw new UserError(`Hồ sơ này đã chốt khóa ${course.name} rồi.`, "courseId");
  const fee = int(f, "fee") ?? course.listedPrice;
  if (fee < 0) throw new UserError("Học phí không được âm.", "fee");
  const warn = feeWarning(fee, course.listedPrice);
  if (warn && !f.get("confirmFee")) throw new UserError(`${warn} Nếu đúng, tick ô "Học phí đúng" rồi bấm lại.`, "confirmFee");
  await db.waitlistEntry.create({ data: { leadId, courseId, saleId, addedAt: toDate(todayVN()), preferredTime: opt(f, "preferredTime"), fee, note: opt(f, "note") } });
  await db.lead.update({ where: { id: leadId }, data: { status: "REGISTERED" } });
  return course.name;
}

/** Sale chốt khóa cho hồ sơ: vào danh sách chờ lớp, hồ sơ chuyển “Đã đăng ký”. */
export async function closeCourse(leadId: string, _: ActionResult, f: FormData) {
  return run(async () => {
    const user = await requirePermission("lead.work");
    const lead = await loadLead(user, leadId);
    if (!lead.assignedToId) throw new UserError("Hồ sơ chưa có sale phụ trách. Hãy giao cho một sale trước khi chốt khóa.");
    const name = await addWaitlist(leadId, lead.assignedToId, f);
    await audit(user.id, "close", "Lead", leadId, { course: name });
    return `Đã chốt khóa ${name}, học viên vào danh sách chờ lớp.`;
  }, PATHS);
}

/** Sale tự thêm học viên của mình thẳng vào danh sách chờ (không qua data được phân công). */
export async function addOwnWaiting(_: ActionResult, f: FormData) {
  return run(async () => {
    const user = await requirePermission("lead.work");
    const fields = readLeadFields(f);
    if (!fields.studentPhone && !fields.parentPhone) throw new UserError("Nhập ít nhất một SĐT (học sinh hoặc phụ huynh).", "parentPhone");
    let saleId = user.id;
    if (can(user.role, "lead.manage")) {
      saleId = req(f, "saleId", "sale");
      if (!(await db.user.findFirst({ where: { id: saleId, role: "SALE", active: true } }))) throw new UserError("Chọn sale hợp lệ.", "saleId");
    }
    const phones = [fields.studentPhone, fields.parentPhone].filter(Boolean) as string[];
    const same = await db.lead.findMany({ where: { OR: [{ studentPhone: { in: phones } }, { parentPhone: { in: phones } }] }, include: { assignedTo: true }, take: 20 });
    // Cùng tên + cùng SĐT = đúng khách đó. Sale không được "Vẫn thêm" để lấy khách của sale khác:
    // chỉ quản lý / admin chuyển khách (nút Giao lại – có lưu nhật ký).
    const mine = (l: (typeof same)[number]) => l.assignedToId === saleId;
    const twin = same.find((l) => matchPerson({ name: fields.studentName, phones, birth: null }, [{ ref: l.code, name: l.studentName, phones: [l.studentPhone, l.parentPhone].filter(Boolean) as string[], birth: null }]).dup);
    if (twin && twin.assignedToId && !mine(twin) && !can(user.role, "lead.manage")) {
      throw new UserError(`Khách này đã là hồ sơ ${twin.code} của sale ${twin.assignedTo?.shortName ?? twin.assignedTo?.fullName}. Nhờ quản lý chuyển hồ sơ sang bạn (Giao lại) thay vì tạo hồ sơ mới.`, "studentName");
    }
    const ex = same[0];
    if (ex && f.get("force") !== "1") {
      throw new UserError(`SĐT này đã có trong hồ sơ ${ex.code} (${ex.studentName}${ex.assignedTo ? `, sale ${ex.assignedTo.shortName ?? ex.assignedTo.fullName}` : ", chưa phân công"}). Nếu là người khác (VD anh chị em dùng chung SĐT phụ huynh), tick “Vẫn thêm”.`, "parentPhone");
    }
    if (ex) fields.note = [fields.note, `Chung SĐT với ${ex.code} (${ex.studentName}).`].filter(Boolean).join(" ").slice(0, 1000);
    const [code] = await nextLeadCode(1);
    const lead = await db.lead.create({
      data: { code, seq: 0, receivedAt: toDate(todayVN()), ...fields, source: SALE_OWN_SOURCE, assignedToId: saleId, assignedAt: new Date(), status: "REGISTERED", createdById: user.id },
    });
    const name = await addWaitlist(lead.id, saleId, f);
    await audit(user.id, "create", "Lead", lead.id, { code, course: name });
    return `Đã thêm ${fields.studentName} (${code}) vào danh sách chờ khóa ${name}.`;
  }, PATHS);
}

export async function cancelWaitlist(entryId: string, _: ActionResult, f: FormData) {
  return run(async () => {
    const user = await requirePermission("lead.manage");
    const e = await db.waitlistEntry.findUniqueOrThrow({ where: { id: entryId } });
    if (e.status !== "WAITING") throw new UserError("Chỉ hủy được học viên đang chờ (chưa xếp lớp).");
    const paid = (await db.payment.aggregate({ where: { entryId, voidedAt: null }, _sum: { amount: true } }))._sum.amount ?? 0;
    if (paid > 0) throw new UserError(`Học viên đã đóng ${paid.toLocaleString("vi-VN")}đ cho khóa này. Hãy hủy các lần thu (hoặc làm phiếu chi hoàn tiền) trước khi hủy chốt.`);
    await db.waitlistEntry.update({ where: { id: entryId }, data: { status: "CANCELLED", cancelReason: req(f, "reason", "lý do hủy chờ") } });
    await db.lead.update({ where: { id: e.leadId }, data: { status: "POSTPONED" } });
    await audit(user.id, "cancel-wait", "WaitlistEntry", entryId);
    return "Đã bỏ học viên khỏi danh sách chờ (hồ sơ chuyển Tạm hoãn).";
  }, PATHS);
}


/** Cảnh báo (không chặn): học viên vừa xếp đang học lớp khác trùng giờ với lớp này. */
async function studentTimeClashes(classId: string, leadIds: string[]) {
  const plan = (c: { startDate: Date; endDate: Date | null; schedules: { weekday: number; startTime: string; endTime: string }[] }): WeeklyPlan =>
    ({ rules: c.schedules, start: toDay(c.startDate), end: c.endDate ? toDay(c.endDate) : null });
  const sched = { where: { validTo: null }, select: { weekday: true, startTime: true, endTime: true } } as const;
  const target = await db.class.findUniqueOrThrow({ where: { id: classId }, select: { startDate: true, endDate: true, schedules: sched } });
  const leads = await db.lead.findMany({ where: { id: { in: leadIds }, studentId: { not: null } }, select: { studentId: true, studentName: true } });
  const others = await db.enrollment.findMany({
    where: { studentId: { in: leads.map((l) => l.studentId!) }, status: "ACTIVE", classId: { not: classId }, class: { status: "OPEN" } },
    select: { studentId: true, class: { select: { code: true, startDate: true, endDate: true, schedules: sched } } },
  });
  const out: string[] = [];
  for (const e of others) {
    const hit = weeklyOverlap(plan(target), plan(e.class));
    if (hit) out.push(`${leads.find((l) => l.studentId === e.studentId)?.studentName} đang học lớp ${e.class.code} (${hit})`);
  }
  return out;
}

/** Admin duyệt người chờ vào lớp: tạo (hoặc dùng lại) hồ sơ học viên và ghi danh. */
export async function placeWaitlist(_: ActionResult, f: FormData) {
  return run(async () => {
    const user = await requirePermission("lead.manage");
    const ids = f.getAll("entryIds").map(String).filter(Boolean);
    if (ids.length === 0) throw new UserError("Tick chọn ít nhất một học viên.");
    const classId = req(f, "classId", "lớp");
    const joinDate = day(f, "joinDate", "ngày vào học");
    const cls = await db.class.findUniqueOrThrow({ where: { id: classId }, include: { course: true, _count: { select: { enrollments: { where: { status: "ACTIVE" } } } } } });
    const entries = await db.waitlistEntry.findMany({ where: { id: { in: ids }, status: "WAITING" }, include: { lead: true, course: true } });
    if (entries.length === 0) throw new UserError("Các học viên đã chọn không còn ở danh sách chờ.");
    if (cls.endDate && joinDate > toDay(cls.endDate)) throw new UserError(`Ngày vào học ${fmtDate(joinDate)} sau ngày kết thúc lớp ${cls.code} (${fmtDate(cls.endDate)}).`, "joinDate");
    const wrong = entries.find((e) => cls.courseId && e.courseId !== cls.courseId);
    if (wrong) throw new UserError(`Lớp ${cls.code} thuộc khóa ${cls.course?.name}, còn ${wrong.lead.studentName} chờ khóa ${wrong.course.name}.`, "classId");
    if (cls.maxStudents && cls._count.enrollments + entries.length > cls.maxStudents) throw new UserError(`Lớp ${cls.code} còn ${Math.max(0, cls.maxStudents - cls._count.enrollments)} chỗ (tối đa ${cls.maxStudents}), bạn chọn ${entries.length} học viên.`, "classId");
    // Học viên đang học lớp khác trùng giờ: cảnh báo, tick "Vẫn xếp" thì cho qua.
    const clash = await studentTimeClashes(classId, entries.map((e) => e.leadId));
    if (clash.length && !f.get("confirmClash")) throw new UserError(`Trùng giờ: ${clash.join("; ")}. Nếu vẫn muốn xếp, tick ô "Vẫn xếp dù trùng giờ" rồi bấm lại.`, "confirmClash");
    // Vào lớp giữa khóa: tick "Tính học phí theo buổi còn lại" thì giảm học phí chốt theo tỷ lệ buổi còn lại.
    // Người thu sửa tay học phí mới (chỉ khi xếp 1 học viên); để trống thì dùng gợi ý theo buổi còn lại.
    const manualFee = int(f, "newFee");
    if (manualFee !== null && entries.length !== 1) throw new UserError("Sửa tay học phí chỉ dùng khi xếp 1 học viên. Bỏ trống ô này để dùng học phí gợi ý.", "newFee");
    if (manualFee !== null && manualFee > entries[0].fee) throw new UserError(`Học phí mới không được lớn hơn học phí đã chốt (${entries[0].fee.toLocaleString("vi-VN")}đ).`, "newFee");
    const prorata = (f.get("prorata") === "1" && !!cls.totalSessions) || manualFee !== null;
    const remaining = cls.totalSessions ? await db.session.count({ where: { classId, source: "SCHEDULE", status: "SCHEDULED", date: { gte: toDate(joinDate) } } }) : 0;
    let created = 0, cutTotal = 0;
    await db.$transaction(async (tx) => {
      for (const e of entries) {
        const l = e.lead;
        const had = !!l.studentId;
        const studentId = await ensureStudent(tx, l);
        if (prorata) {
          const fee = manualFee ?? proRataFee(e.fee, remaining, cls.totalSessions!);
          cutTotal += await reduceEntryFee(tx, e.id, fee, studentId, manualFee !== null ? `vào lớp ${cls.code} giữa khóa, học phí sửa tay ${fee.toLocaleString("vi-VN")}đ` : `vào lớp ${cls.code} giữa khóa, học ${remaining}/${cls.totalSessions} buổi`);
        }
        if (!had && !(await tx.lead.findFirst({ where: { studentId, id: { not: l.id } } })) && !(await tx.enrollment.count({ where: { studentId } }))) created++;
        const ex = await tx.enrollment.findFirst({ where: { classId, studentId } });
        const enr = ex
          ? await tx.enrollment.update({ where: { id: ex.id }, data: { status: "ACTIVE", leaveDate: null } })
          : await tx.enrollment.create({ data: { classId, studentId, joinDate: toDate(joinDate) } });
        await tx.waitlistEntry.update({ where: { id: e.id }, data: { status: "PLACED", classId, enrollmentId: enr.id, placedAt: toDate(joinDate), placedById: user.id } });
        await attachEntryToClass(tx, e.id, classId, cls.name, studentId);
      }
    });
    await audit(user.id, "place", "Class", classId, { entries: entries.map((e) => e.id), ...(prorata ? { remaining, total: cls.totalSessions, cutTotal } : {}) });
    return `Đã xếp ${entries.length} học viên vào lớp ${cls.code}${created ? ` (tạo mới ${created} hồ sơ học viên)` : ""}${cutTotal ? `. Giảm học phí ${manualFee !== null ? "(sửa tay)" : `theo buổi còn lại (${remaining}/${cls.totalSessions} buổi)`}: tổng ${cutTotal.toLocaleString("vi-VN")}đ` : ""}.`;
  }, PATHS);
}
