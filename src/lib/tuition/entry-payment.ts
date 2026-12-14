import type { Prisma, PrismaClient } from "@prisma/client";
import { postEntry } from "../accounting/posting";
import { nextEntryNo } from "../accounting/vouchers";
import { createCashTxn } from "../accounting/cash-service";
import { monthOf, todayVN, toDate } from "../dates";
import { ensureStudent } from "../leads/student";
import type { InvoiceItem } from "./summary";

// Chỉ dùng import tương đối: file này cũng được dùng bởi prisma/seed (chạy không có alias "@/").
type Tx = PrismaClient | Prisma.TransactionClient;

/** Lỗi nghiệp vụ khi thu tiền; action chuyển thành thông báo cho người dùng. */
export class PayError extends Error {
  constructor(message: string, public field?: string) { super(message); this.name = "PayError"; }
}

/** Thu học phí theo lượt chốt khóa ở Tuyển sinh (chưa cần xếp lớp). Tự tạo hồ sơ học viên, ghi nhận phải thu một lần theo học phí đã chốt rồi lưu từng lần thu. */
export async function recordEntryPayment(tx: Tx, i: {
  entryId: string; amount: number; method: "CASH" | "TRANSFER"; accountId: string; day: string; note?: string | null; txnRef?: string | null; actorId: string; idempotencyKey: string;
}) {
  const dup = await tx.payment.findUnique({ where: { idempotencyKey: i.idempotencyKey } });
  if (dup) return dup;
  if (!(i.amount > 0)) throw new PayError("Số tiền thu phải lớn hơn 0.");
  if (i.day > todayVN()) throw new PayError("Ngày thu không được sau hôm nay.", "paidAt");
  const e = await tx.waitlistEntry.findUniqueOrThrow({ where: { id: i.entryId }, include: { lead: true, course: true, class: true } });
  if (e.status === "CANCELLED") throw new PayError("Hồ sơ này đã hủy chốt khóa.");
  const paid = (await tx.payment.aggregate({ where: { entryId: e.id, voidedAt: null }, _sum: { amount: true } }))._sum.amount ?? 0;
  if (i.amount > e.fee - paid) throw new PayError(`Học phí đã chốt ${e.fee.toLocaleString("vi-VN")}đ, đã thu ${paid.toLocaleString("vi-VN")}đ, chỉ còn ${Math.max(0, e.fee - paid).toLocaleString("vi-VN")}đ.`, "amount");
  const studentId = await ensureStudent(tx, e.lead);
  const invoices = await tx.invoice.findMany({ where: { studentId } });
  let invoice = invoices.find((v) => ((v.lockedDetail ?? []) as InvoiceItem[]).some((it) => it.entryId === e.id));
  const className = e.class?.name ?? e.course.name;
  if (!invoice) {
    const today = todayVN();
    // Chưa có lớp: ghi Có 3387 (doanh thu chưa thực hiện); khi xếp lớp mới chuyển sang 5113 (xem attachEntryToClass).
    const deferred = !e.classId;
    const item: InvoiceItem = { classId: e.classId ?? `entry:${e.id}`, entryId: e.id, className, gross: e.fee, discount: 0, amount: e.fee, ...(deferred ? { deferred } : {}) };
    const same = invoices.find((v) => v.month === monthOf(today));
    invoice = same
      ? await tx.invoice.update({ where: { id: same.id }, data: { lockedAmount: (same.lockedAmount ?? 0) + e.fee, lockedDetail: [...((same.lockedDetail ?? []) as InvoiceItem[]), item] as never } })
      : await tx.invoice.create({ data: { studentId, month: monthOf(today), status: "LOCKED", lockedAmount: e.fee, lockedDetail: [item] as never, lockedAt: new Date(), lockedById: i.actorId } });
    await postEntry(tx, {
      date: toDate(today), voucherType: "HP", voucherNo: await nextEntryNo(tx, "HP", today),
      description: `Ghi nhận học phí ${className} – ${e.lead.studentName}`, sourceType: "Invoice", sourceId: invoice.id,
      lines: [{ accountCode: "131", debit: e.fee, studentId }, { accountCode: deferred ? "3387" : "5113", credit: e.fee, studentId }],
    });
  }
  const payment = await tx.payment.create({
    data: { invoiceId: invoice.id, classId: e.classId, entryId: e.id, amount: i.amount, method: i.method, paidAt: toDate(i.day), collectedById: i.actorId, idempotencyKey: i.idempotencyKey, note: i.note ?? null, txnRef: i.txnRef ?? null },
  });
  const cat = await tx.txnCategory.findUnique({ where: { code: "THU_HP" } });
  await createCashTxn(tx, {
    type: "IN", accountId: i.accountId, day: i.day, amount: i.amount, categoryId: cat?.id,
    description: `Thu học phí ${className} – ${e.lead.studentName}${i.note ? ` (${i.note})` : ""}`,
    counterparty: e.lead.studentName, studentId, paymentId: payment.id,
    other: { accountCode: "131", studentId },
  });
  return payment;
}

/** Khi xếp lớp: gắn các khoản đã thu / phiếu học phí của lượt chốt vào lớp để công nợ theo lớp khớp. */
export async function attachEntryToClass(tx: Tx, entryId: string, classId: string, className: string, studentId: string, day: string = todayVN()) {
  await tx.payment.updateMany({ where: { entryId }, data: { classId } });
  const invoices = await tx.invoice.findMany({ where: { studentId } });
  for (const v of invoices) {
    const items = (v.lockedDetail ?? []) as InvoiceItem[];
    const it = items.find((x) => x.entryId === entryId);
    if (!it) continue;
    await tx.invoice.update({ where: { id: v.id }, data: { lockedDetail: items.map((x) => (x.entryId === entryId ? { ...x, classId, className, deferred: undefined } : x)) as never } });
    // Học phí thu trước đang treo 3387 → ghi nhận doanh thu khi vào lớp.
    if (it.deferred && it.amount > 0) {
      await postEntry(tx, {
        date: toDate(day), voucherType: "HP", voucherNo: await nextEntryNo(tx, "HP", day),
        description: `Ghi nhận doanh thu khi xếp lớp ${className}`, sourceType: "Invoice", sourceId: v.id,
        lines: [{ accountCode: "3387", debit: it.amount, studentId }, { accountCode: "5113", credit: it.amount, studentId, classId }],
      });
    }
  }
}

/**
 * Giảm học phí đã chốt của một lượt chốt khóa xuống `newFee` (VD vào lớp giữa khóa, tính theo buổi còn lại).
 * Đã ghi nhận phải thu (đã thu lần đầu) thì ghi bút toán giảm: Nợ 3387 (hoặc 5113 nếu đã vào lớp) / Có 131.
 * Trả về số tiền giảm (0 nếu không đổi). Chặn nếu số đã thu lớn hơn học phí mới.
 */
export async function reduceEntryFee(tx: Tx, entryId: string, newFee: number, studentId: string, reason: string, day: string = todayVN()) {
  const e = await tx.waitlistEntry.findUniqueOrThrow({ where: { id: entryId } });
  const cut = e.fee - newFee;
  if (cut <= 0) return 0;
  const paid = (await tx.payment.aggregate({ where: { entryId, voidedAt: null }, _sum: { amount: true } }))._sum.amount ?? 0;
  if (paid > newFee) throw new PayError(`Đã thu ${paid.toLocaleString("vi-VN")}đ, lớn hơn học phí theo buổi còn lại ${newFee.toLocaleString("vi-VN")}đ. Hoàn tiền thừa trước, hoặc bỏ tick tính theo buổi còn lại.`);
  await tx.waitlistEntry.update({ where: { id: entryId }, data: { fee: newFee } });
  for (const v of await tx.invoice.findMany({ where: { studentId } })) {
    const items = (v.lockedDetail ?? []) as InvoiceItem[];
    const it = items.find((x) => x.entryId === entryId);
    if (!it) continue;
    const next = items.map((x) => (x.entryId === entryId ? { ...x, discount: x.discount + cut, amount: x.amount - cut, note: [x.note, reason].filter(Boolean).join("; ") } : x));
    await tx.invoice.update({ where: { id: v.id }, data: { lockedAmount: (v.lockedAmount ?? 0) - cut, lockedDetail: next as never } });
    await postEntry(tx, {
      date: toDate(day), voucherType: "HP", voucherNo: await nextEntryNo(tx, "HP", day),
      description: `Giảm học phí: ${reason}`, sourceType: "Invoice", sourceId: v.id,
      lines: [{ accountCode: it.deferred ? "3387" : "5113", debit: cut, studentId }, { accountCode: "131", credit: cut, studentId }],
    });
  }
  return cut;
}
