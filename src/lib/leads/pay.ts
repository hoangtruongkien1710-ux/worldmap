import { db } from "@/lib/db";
import { toDay } from "@/lib/dates";
import type { EntryPayInfo, PayAccount } from "@/components/tuyen-sinh/entry-pay";

/** Các lần thu và số đã đóng của từng lượt chốt khóa, dùng cho nút Thu ở Tuyển sinh. */
export async function loadEntryPays(entries: { id: string; fee: number; course: { name: string }; lead: { studentName: string } }[]) {
  const pays = entries.length ? await db.payment.findMany({ where: { entryId: { in: entries.map((e) => e.id) } }, orderBy: { paidAt: "asc" } }) : [];
  return new Map(entries.map((e) => {
    const mine = pays.filter((p) => p.entryId === e.id);
    const paid = Math.min(e.fee, mine.filter((p) => !p.voidedAt).reduce((s, p) => s + p.amount, 0));
    const info: EntryPayInfo = {
      id: e.id, studentName: e.lead.studentName, courseName: e.course.name, fee: e.fee, paid,
      payments: mine.map((p) => ({ id: p.id, amount: p.amount, method: p.method, paidAt: toDay(p.paidAt), note: p.note, txnRef: p.txnRef, voided: !!p.voidedAt })),
    };
    return [e.id, info] as const;
  }));
}

export async function loadPayAccounts(): Promise<PayAccount[]> {
  return db.cashAccount.findMany({ where: { active: true }, orderBy: { name: "asc" }, select: { id: true, name: true, kind: true } });
}
