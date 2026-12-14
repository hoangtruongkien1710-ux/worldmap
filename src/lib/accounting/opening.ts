import type { Prisma, PrismaClient } from "@prisma/client";
import { postEntry } from "./posting";

// Chỉ import tương đối: seed cũng dùng file này.
type Tx = PrismaClient | Prisma.TransactionClient;

/**
 * Ghi số dư đầu kỳ của một quỹ / tài khoản ngân hàng vào sổ cái: Nợ 1111/1121 – Có 411 (vốn chủ sở hữu).
 * Gọi lại mỗi khi đổi số dư đầu: xóa bút toán cũ rồi ghi lại, để bảng cân đối luôn khớp sổ quỹ.
 */
export async function syncOpeningEntry(tx: Tx, accountId: string) {
  const a = await tx.cashAccount.findUniqueOrThrow({ where: { id: accountId } });
  const old = await tx.journalEntry.findMany({ where: { sourceType: "CashOpening", sourceId: a.id }, select: { id: true } });
  if (old.length) {
    await tx.journalLine.deleteMany({ where: { entryId: { in: old.map((e) => e.id) } } });
    await tx.journalEntry.deleteMany({ where: { id: { in: old.map((e) => e.id) } } });
  }
  if (!a.openingBalance) return;
  const amt = Math.abs(a.openingBalance);
  const cash = { accountCode: a.ledgerCode, cashAccountId: a.id, ...(a.openingBalance > 0 ? { debit: amt } : { credit: amt }) };
  const equity = { accountCode: "411", ...(a.openingBalance > 0 ? { credit: amt } : { debit: amt }) };
  await postEntry(tx, {
    date: a.openingDate, voucherType: "SDDK", voucherNo: `SDDK-${a.code}`, description: `Số dư đầu kỳ ${a.name}`,
    sourceType: "CashOpening", sourceId: a.id, lines: [cash, equity],
  });
}
