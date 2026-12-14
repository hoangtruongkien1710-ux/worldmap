import type { Prisma, PrismaClient } from "@prisma/client";

// Chỉ import tương đối: seed cũng đi qua postEntry.
type Tx = PrismaClient | Prisma.TransactionClient;

export const LOCK_KEY = "books.lockedMonths";

/** Lỗi ghi sổ vào tháng đã khóa: hiện nguyên văn cho người dùng. */
export class BookLockedError extends Error {
  name = "BookLockedError";
}

/** Danh sách tháng đã khóa sổ (yyyy-MM), tăng dần. */
export async function lockedMonths(tx: Tx): Promise<string[]> {
  const s = await tx.setting.findUnique({ where: { key: LOCK_KEY } });
  return Array.isArray(s?.value) ? (s.value as unknown[]).filter((m): m is string => typeof m === "string").sort() : [];
}

/** Ngày thuộc tháng đã khóa? (khóa tháng nào chỉ chặn đúng tháng đó). */
export function isLocked(months: string[], day: string): boolean {
  return months.includes(day.slice(0, 7));
}

/** Chặn lập / sửa / hủy chứng từ có ngày trong tháng đã khóa sổ. */
export async function assertOpenDay(tx: Tx, ...days: string[]) {
  const months = await lockedMonths(tx);
  const hit = days.find((d) => isLocked(months, d));
  if (hit) throw new BookLockedError(`Tháng ${hit.slice(5, 7)}/${hit.slice(0, 4)} đã khóa sổ, không lập / sửa / hủy chứng từ trong tháng này. Nhờ quản trị viên mở khóa nếu cần.`);
}
