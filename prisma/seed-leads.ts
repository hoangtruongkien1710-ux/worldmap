/**
 * Dữ liệu mẫu phân hệ Tuyển sinh & Sale: 9 sale (mỗi người một tài khoản), 3 đợt nhập data, hồ sơ đã chia theo dải STT,
 * nhật ký gọi, danh sách chờ lớp và vài học viên đã xếp lớp. Toàn bộ là dữ liệu giả (SĐT dạng 099x…).
 * Chạy một lần (đánh dấu Setting "seed.leads").
 */
import type { PrismaClient } from "@prisma/client";
import { addDays, toDate } from "../src/lib/dates";
import { attachEntryToClass, recordEntryPayment } from "../src/lib/tuition/entry-payment";
import { ensureStudent } from "../src/lib/leads/student";

const MARK = "seed.leads";
const SALES = [
  ["sale.thuy", "Nguyễn Thanh Thủy", "Thủy"], ["sale.trang", "Phạm Minh Trang", "Trang"], ["sale.hang", "Lê Thu Hằng", "Hằng"],
  ["sale.hong", "Trần Thị Hồng", "Hồng"], ["sale.hien", "Vũ Thu Hiển", "Hiển"], ["sale.chiem", "Đỗ Văn Chiêm", "Chiêm"],
  ["sale.huyen", "Hoàng Ngọc Huyền", "Huyền"], ["sale.datbeo", "Nguyễn Tiến Đạt", "Đạt béo"], ["sale.datgay", "Lê Quốc Đạt", "Đạt gầy"],
] as const;
const HO = ["Nguyễn", "Trần", "Lê", "Phạm", "Hoàng", "Vũ", "Đặng", "Bùi", "Đỗ", "Ngô"];
const DEM = ["Minh", "Gia", "Bảo", "Khánh", "Thu", "Ngọc", "Quang", "Hải", "Anh", "Tuấn", "Phương", "Hồng"];
const TEN = ["An", "Bình", "Chi", "Dũng", "Giang", "Hà", "Khoa", "Lan", "Linh", "Nam", "Phúc", "Quân", "Thảo", "Trang", "Vy", "Yến", "Hiếu", "Mai", "Long", "Nhi"];
const SCHOOLS = ["THCS Nguyễn Du", "THCS Lê Lợi", "THPT Trần Phú", "THPT Lê Quý Đôn", "ĐH Kinh tế", "ĐH Ngoại thương", "Đã đi làm"];
const INTEREST: [string, string][] = [["HSK 1", "HSK 1"], ["HSK 1", "Tiếng Trung cho người mới"], ["HSK 2", "HSK 2"], ["HSK 3", "HSK 3"], ["HSK 4", "HSK 4"], ["IELTS FDN", "IELTS cho lớp 6"], ["IELTS M1", "IELTS 4.0"], ["IELTS M2", "IELTS lớp 9"], ["IELTS M3", "IELTS 6.0"], ["TOEIC BASIC", "TOEIC mất gốc"]];
const SOURCES = ["Facebook", "Website", "Zalo", "Giới thiệu", "Điện thoại"];
const CALLS = ["Gọi lần 1, phụ huynh bận hẹn gọi lại", "Tư vấn lộ trình và học phí, phụ huynh quan tâm", "Nhắn Zalo gửi lịch khai giảng", "Phụ huynh hỏi lịch học tối, đã gửi 2 lớp phù hợp", "Hẹn cho học sinh học thử", "Phụ huynh cần hỏi ý kiến gia đình"];

export async function seedLeads(db: PrismaClient, rand: () => number, today: string, passwordHash: string, branchId: string) {
  if (await db.setting.findUnique({ where: { key: MARK } })) return;
  const admin = await db.user.findUnique({ where: { username: "admin" } });
  if (!admin) return;
  const pick = <T,>(a: readonly T[]) => a[Math.floor(rand() * a.length)];
  const sales = [];
  for (const [username, fullName, shortName] of SALES) {
    sales.push(await db.user.upsert({ where: { username }, update: { role: "SALE", shortName }, create: { username, fullName, shortName, role: "SALE", passwordHash, branchId, phone: null } }));
  }
  const courses = new Map((await db.course.findMany()).map((c) => [c.code, c]));
  const classes = await db.class.findMany({ where: { status: "OPEN", courseId: { not: null } }, include: { _count: { select: { enrollments: { where: { status: "ACTIVE" } } } } }, orderBy: { startDate: "asc" } });
  const room = new Map(classes.map((c) => [c.id, c._count.enrollments]));

  let phoneN = 0;
  const phone = () => `0990${String(100_000 + (phoneN++) * 7 + Math.floor(rand() * 5)).slice(-6)}`;
  let codeN = (await db.lead.count()) + 1;
  const code = () => `HS${String(codeN++).padStart(4, "0")}`;
  const name = () => `${pick(HO)} ${pick(DEM)} ${pick(TEN)}`;

  const BATCHES = [
    { source: "Form Facebook – chiến dịch HSK tháng 11", ago: 20, rows: 60, file: "form-facebook-hsk-11.xlsx", interest: [0, 1, 2, 3, 4] },
    { source: "Form Website – IELTS tháng 11", ago: 11, rows: 40, file: "form-website-ielts-11.xlsx", interest: [5, 6, 7, 8] },
    { source: "Zalo OA – ưu đãi tháng 12", ago: 2, rows: 30, file: "zalo-oa-12.xlsx", interest: [0, 2, 5, 6, 9] },
  ];
  const STATUS = ["NEW", "UNREACHABLE", "CONSULTED", "CONSULTED", "TRIAL_BOOKED", "TRIAL_DONE", "REGISTERED", "REGISTERED", "POSTPONED", "DROPPED"] as const;
  const toWait: { leadId: string; saleId: string; courseCode: string; at: string }[] = [];

  for (const [bi, b] of BATCHES.entries()) {
    const importedAt = new Date(Date.now() - b.ago * 86_400_000);
    const batch = await db.leadImportBatch.create({ data: { source: b.source, fileName: b.file, importedAt, importedById: admin.id, rowCount: b.rows, skippedDup: bi === 0 ? 3 : 0, note: bi === 2 ? "Chưa chia hết, còn 10 hồ sơ cuối" : null } });
    const per = Math.ceil(b.rows / (bi === 2 ? 3 : sales.length - bi)); // dải STT mỗi sale
    for (let seq = 1; seq <= b.rows; seq++) {
      const idx = Math.floor((seq - 1) / per);
      const sale = bi === 2 && seq > 20 ? null : sales[(idx + bi * 3) % sales.length];
      const [courseCode, text] = INTEREST[pick(b.interest)];
      const adult = courseCode.startsWith("HSK") || courseCode.startsWith("TOEIC");
      const received = addDays(today, -b.ago + Math.floor(rand() * 3));
      const status = sale ? pick(STATUS) : "NEW";
      const l = await db.lead.create({
        data: {
          code: code(), seq, batchId: batch.id, receivedAt: toDate(received), studentName: name(), gender: pick(["Nam", "Nữ"]), school: pick(SCHOOLS),
          studentPhone: adult || rand() < 0.4 ? phone() : null, parentName: adult ? null : name(), parentRelation: adult ? null : pick(["Mẹ", "Cha"]), parentPhone: adult ? null : phone(),
          interestText: text, source: pick(SOURCES), assignedToId: sale?.id ?? null, assignedAt: sale ? importedAt : null, status,
          need: status === "NEW" ? null : "Muốn học " + text, nextAction: status === "CONSULTED" || status === "TRIAL_BOOKED" ? "Gọi nhắc, chốt khóa" : null,
          nextActionDate: status === "CONSULTED" || status === "TRIAL_BOOKED" ? toDate(addDays(today, 1 + Math.floor(rand() * 4))) : null, createdById: admin.id,
        },
      });
      if (sale && status !== "NEW") {
        for (let k = 0; k < 1 + Math.floor(rand() * 3); k++) {
          await db.leadContact.create({ data: { leadId: l.id, at: new Date(importedAt.getTime() + (k + 1) * 86_400_000 + 3_600_000 * (9 + k)), userId: sale.id, channel: pick(["Điện thoại", "Zalo"]), content: pick(CALLS), result: status === "UNREACHABLE" ? "Không nghe máy" : null } });
        }
      }
      if (status === "REGISTERED" && sale) toWait.push({ leadId: l.id, saleId: sale.id, courseCode, at: addDays(received, 3) });
    }
  }

  // Sale tự tìm học viên, thêm thẳng vào danh sách chờ.
  const OWN: [string, string][] = [["HSK 1", "Thủy"], ["HSK 1", "Trang"], ["HSK 3", "Hằng"], ["IELTS M1", "Hiển"], ["IELTS FDN", "Đạt béo"], ["HSK 2", "Chiêm"], ["TOEIC BASIC", "Huyền"], ["IELTS M2", "Hồng"]];
  for (const [courseCode, short] of OWN) {
    const sale = sales.find((s) => s.shortName === short)!;
    const adult = courseCode.startsWith("HSK") || courseCode.startsWith("TOEIC");
    const l = await db.lead.create({ data: { code: code(), seq: 0, receivedAt: toDate(addDays(today, -Math.floor(rand() * 6))), studentName: name(), school: pick(SCHOOLS), studentPhone: adult ? phone() : null, parentName: adult ? null : name(), parentRelation: adult ? null : "Mẹ", parentPhone: adult ? null : phone(), interestText: courseCode, source: "Sale tự tìm", assignedToId: sale.id, assignedAt: new Date(), status: "REGISTERED", createdById: sale.id } });
    toWait.push({ leadId: l.id, saleId: sale.id, courseCode, at: addDays(today, -Math.floor(rand() * 5)) });
  }

  // Danh sách chờ; vài người đã được admin xếp vào lớp (nếu lớp còn chỗ).
  let student = (await db.student.count({ where: { code: { startsWith: "HV" } } })) + 1000;
  for (const w of toWait) {
    const course = courses.get(w.courseCode);
    if (!course) { await db.lead.update({ where: { id: w.leadId }, data: { status: "CONSULTED" } }); continue; }
    const cls = classes.find((c) => c.courseId === course.id && (c.maxStudents ?? 99) - (room.get(c.id) ?? 0) > 1);
    const place = !!cls && rand() < 0.3;
    const entry = await db.waitlistEntry.create({ data: { leadId: w.leadId, courseId: course.id, saleId: w.saleId, addedAt: toDate(w.at), preferredTime: pick(["Tối 2-4-6", "Cuối tuần", "Sau 18h", null]) } });
    if (place && cls) {
      const l = await db.lead.findUniqueOrThrow({ where: { id: w.leadId } });
      const s = await db.student.create({ data: { code: `HV${String(++student).padStart(4, "0")}`, fullName: l.studentName, branchId, school: l.school, phone: l.studentPhone, parentName: l.parentName, parentRelation: l.parentRelation, parentPhone: l.parentPhone, note: `Từ hồ sơ tuyển sinh ${l.code}` } });
      const joinDate = toDate(addDays(w.at, 2) > today ? today : addDays(w.at, 2));
      const enr = await db.enrollment.create({ data: { classId: cls.id, studentId: s.id, joinDate } });
      await db.waitlistEntry.update({ where: { id: entry.id }, data: { status: "PLACED", classId: cls.id, enrollmentId: enr.id, placedAt: joinDate, placedById: admin.id } });
      await db.lead.update({ where: { id: l.id }, data: { studentId: s.id } });
      room.set(cls.id, (room.get(cls.id) ?? 0) + 1);
    }
  }
  await db.setting.create({ data: { key: MARK, value: true } });
}

/**
 * Mock xếp lớp: mỗi lớp tối đa 15 học viên; học viên chốt khóa có học phí (DT); người đã vào lớp có đóng tiền
 * (đủ / một phần / chưa), người còn chờ là “hẹn đăng ký nhưng chưa đóng tiền”. Chạy một lần (Setting "seed.leads2").
 */
export async function seedLeadsPlacement(db: PrismaClient, rand: () => number, today: string) {
  const MARK2 = "seed.leads2";
  if (await db.setting.findUnique({ where: { key: MARK2 } })) return;
  if (!(await db.setting.findUnique({ where: { key: MARK } }))) return;
  const admin = await db.user.findUnique({ where: { username: "admin" } });
  const branch = await db.branch.findFirst();
  const accs = Object.fromEntries((await db.cashAccount.findMany()).map((a) => [a.code, a]));
  const sales = await db.user.findMany({ where: { role: "SALE", active: true } });
  if (!admin || !branch || sales.length === 0) return;
  const pick = <T,>(a: readonly T[]) => a[Math.floor(rand() * a.length)];
  const rnd100k = (v: number) => Math.round(v / 100_000) * 100_000;

  await db.class.updateMany({ where: { status: "OPEN" }, data: { maxStudents: 15 } });
  await db.course.updateMany({ data: { classSizeMax: 15 } });
  for (const [i, e] of (await db.waitlistEntry.findMany({ where: { fee: 0 }, include: { course: true } })).entries()) {
    await db.waitlistEntry.update({ where: { id: e.id }, data: { fee: i % 5 === 0 ? rnd100k(e.course.listedPrice * 0.9) : e.course.listedPrice } });
  }

  // Thu tiền theo lượt chốt khóa (đúng như ở màn Tuyển sinh): tự tạo hồ sơ học viên, ghi nhận phải thu và phiếu thu / báo có.
  async function pay(entryId: string, amount: number, day: string, key: string) {
    if (amount <= 0) return;
    const transfer = rand() < 0.75, acc = transfer ? accs.VCB ?? accs.TM : accs.TM;
    if (!acc) return;
    await db.$transaction((tx) => recordEntryPayment(tx, { entryId, amount, method: transfer ? "TRANSFER" : "CASH", accountId: acc.id, day, actorId: admin!.id, idempotencyKey: `seed-ls-${key}-${amount}` }));
  }
  async function place(entryId: string, classId: string, joinDate: string) {
    const e = await db.waitlistEntry.findUniqueOrThrow({ where: { id: entryId }, include: { lead: true, class: true } });
    const cls = await db.class.findUniqueOrThrow({ where: { id: classId } });
    const studentId = await ensureStudent(db, e.lead);
    const enr = (await db.enrollment.findFirst({ where: { classId, studentId } })) ?? (await db.enrollment.create({ data: { classId, studentId, joinDate: toDate(joinDate) } }));
    await db.waitlistEntry.update({ where: { id: entryId }, data: { status: "PLACED", classId, enrollmentId: enr.id, placedAt: toDate(joinDate), placedById: admin!.id } });
    await attachEntryToClass(db, entryId, classId, cls.name, studentId);
  }
  const plan = (fee: number) => { const r = rand(); return r < 0.55 ? fee : r < 0.8 ? rnd100k(fee / 2) : 0; };

  // 1. Học viên đã vào lớp từ trước: gán đóng tiền theo lượt chốt khóa.
  for (const e of await db.waitlistEntry.findMany({ where: { status: "PLACED" } })) {
    await pay(e.id, plan(e.fee), e.placedAt ? e.placedAt.toISOString().slice(0, 10) : today, e.id);
    if (e.classId) await attachEntryToClass(db, e.id, e.classId, (await db.class.findUniqueOrThrow({ where: { id: e.classId } })).name, (await db.lead.findUniqueOrThrow({ where: { id: e.leadId } })).studentId!);
  }
  // 1b. Người còn chờ: một phần đã đóng đủ (chờ admin xếp lớp), một phần đóng một nửa, còn lại chưa đóng.
  for (const e of await db.waitlistEntry.findMany({ where: { status: "WAITING" } })) {
    const r = rand();
    await pay(e.id, r < 0.35 ? e.fee : r < 0.5 ? rnd100k(e.fee / 2) : 0, today, e.id);
  }

  // 2. Thêm học viên đã đóng tiền và được xếp lớp, cùng học viên còn chờ.
  let codeN = (await db.lead.count()) + 1000;
  let ph = 5000;
  const name = () => `${pick(HO)} ${pick(DEM)} ${pick(TEN)}`;
  const classes = await db.class.findMany({ where: { status: "OPEN", courseId: { not: null } }, include: { course: true, _count: { select: { enrollments: { where: { status: "ACTIVE" } } } } } });
  const mk = async (courseId: string, fee: number, placeInto?: { id: string }) => {
    const sale = pick(sales), adult = rand() < 0.5, today0 = today;
    const joined = new Date(Date.now() - Math.floor(rand() * 20) * 86_400_000).toISOString().slice(0, 10);
    const lead = await db.lead.create({
      data: {
        code: `HS${String(++codeN).padStart(4, "0")}`, seq: 0, receivedAt: toDate(joined), studentName: name(), school: pick(SCHOOLS),
        studentPhone: adult ? `0991${String(++ph).padStart(6, "0")}` : null, parentName: adult ? null : name(), parentRelation: adult ? null : pick(["Mẹ", "Cha"]),
        parentPhone: adult ? null : `0992${String(++ph).padStart(6, "0")}`, interestText: "Đăng ký khóa", source: pick(["Facebook", "Giới thiệu", "Zalo", "Website"]),
        assignedToId: sale.id, assignedAt: toDate(joined), status: "REGISTERED", createdById: admin.id,
      },
    });
    const entry = await db.waitlistEntry.create({ data: { leadId: lead.id, courseId, saleId: sale.id, addedAt: toDate(joined), fee, preferredTime: pick(["Tối 2-4-6", "Cuối tuần", null]) } });
    if (!placeInto) return;
    const joinDate = joined > today0 ? today0 : joined;
    await pay(entry.id, plan(fee), joinDate, entry.id);
    await place(entry.id, placeInto.id, joinDate);
  };
  for (const c of classes) {
    const room = 15 - c._count.enrollments;
    const add = Math.min(room - 1, 3 + Math.floor(rand() * 5));
    for (let i = 0; i < add; i++) await mk(c.courseId!, c.course!.listedPrice, c);
  }
  for (const course of await db.course.findMany({ where: { active: true } })) {
    const waiting = Math.floor(rand() * 3); // 0–2 người hẹn đăng ký nhưng chưa đóng tiền
    for (let i = 0; i < waiting; i++) await mk(course.id, course.listedPrice);
  }
  await db.setting.create({ data: { key: MARK2, value: true } });
}

/**
 * Một lần (Setting "seed.v3"): bỏ dữ liệu mẫu cũ của học viên / lớp / học phí vốn không xuất phát từ Tuyển sinh,
 * để tạo lại hoàn toàn từ hồ sơ tuyển sinh. Không đụng tới quỹ, ngân hàng, chi phí, lương.
 */
export async function resetForAdmissions(db: PrismaClient) {
  const MARK3 = "seed.v3";
  if (await db.setting.findUnique({ where: { key: MARK3 } })) return;
  const paid = await db.cashTxn.findMany({ where: { paymentId: { not: null } }, select: { id: true } });
  const ids = paid.map((t) => t.id);
  await db.journalEntry.deleteMany({ where: { OR: [{ sourceType: "Invoice" }, { sourceType: { in: ["CashTxn", "CashTxnVoid"] }, sourceId: { in: ids } }] } });
  await db.cashTxn.deleteMany({ where: { id: { in: ids } } });
  await db.cashTxn.updateMany({ where: { studentId: { not: null } }, data: { studentId: null } });
  await db.payment.deleteMany();
  await db.adjustment.deleteMany();
  await db.invoice.deleteMany();
  await db.attendance.deleteMany();
  await db.waitlistEntry.deleteMany();
  await db.leadContact.deleteMany();
  await db.lead.deleteMany();
  await db.leadImportBatch.deleteMany();
  await db.enrollment.deleteMany();
  await db.student.deleteMany();
  await db.setting.deleteMany({ where: { key: { in: ["seed.leads", "seed.leads2", "seed.studentPhones"] } } });
  await db.setting.create({ data: { key: MARK3, value: true } });
}
