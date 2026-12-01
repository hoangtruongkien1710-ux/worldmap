"use server";

import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";
import { money } from "@/lib/money";
import { PayError, recordEntryPayment } from "@/lib/tuition/entry-payment";
import { voidPayment } from "@/lib/tuition/service";
import type { ActionResult } from "@/components/ui/modal";
import { audit, day, int, opt, req, run, str, UserError } from "./util";

const PATHS = ["/tuyen-sinh", "/hoc-sinh", "/lop-hoc", "/"];

/** Thu học phí ngay ở Tuyển sinh cho một lượt chốt khóa. */
export async function collectEntryPayment(entryId: string, _: ActionResult, f: FormData) {
  return run(async () => {
    const user = await requirePermission("tuition.collect");
    const amount = int(f, "amount", "số tiền") ?? 0;
    try {
      const p = await db.$transaction((tx) => recordEntryPayment(tx, {
        entryId, amount, method: str(f, "method") === "CASH" ? "CASH" : "TRANSFER", accountId: req(f, "accountId", "quỹ / tài khoản nhận tiền"),
        day: day(f, "paidAt", "ngày thu"), note: opt(f, "note"), txnRef: opt(f, "txnRef"), actorId: user.id, idempotencyKey: req(f, "idempotencyKey", "mã giao dịch"),
      }));
      await audit(user.id, "collect", "Payment", p.id, { amount, entryId });
    } catch (e) { if (e instanceof PayError) throw new UserError(e.message, e.field); throw e; }
    return `Đã thu ${money(amount)}.`;
  }, PATHS);
}

/** Hủy một lần thu (ghi bút toán đảo). */
export async function cancelEntryPayment(paymentId: string, _: ActionResult) {
  return run(async () => {
    const user = await requirePermission("tuition.collect");
    await db.$transaction((tx) => voidPayment(tx, paymentId));
    await audit(user.id, "void", "Payment", paymentId);
    return "Đã hủy lần thu.";
  }, PATHS);
}
