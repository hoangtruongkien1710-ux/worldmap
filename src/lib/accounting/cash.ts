export type Txn = { type: "IN" | "OUT" | "TRANSFER"; amount: number; accountId: string; toAccountId: string | null };

/** Ảnh hưởng của một chứng từ lên số dư của tài khoản tiền `accountId`. */
export function signedFor(t: Txn, accountId: string): number {
  if (t.type === "TRANSFER") return t.toAccountId === accountId ? t.amount : t.accountId === accountId ? -t.amount : 0;
  if (t.accountId !== accountId) return 0;
  return t.type === "IN" ? t.amount : -t.amount;
}


/** Số dư thấp nhất của tài khoản từ ngày `day` trở đi nếu chi thêm `amount` vào ngày đó (âm = không đủ tiền). `txns` gồm mọi chứng từ chưa hủy, ngày dạng yyyy-MM-dd. */
export function lowestBalanceAfter(opening: number, txns: (Txn & { day: string })[], accountId: string, day: string, amount: number): number {
  const sorted = [...txns].sort((a, b) => a.day.localeCompare(b.day));
  let bal = opening + sorted.filter((t) => t.day <= day).reduce((s, t) => s + signedFor(t, accountId), 0) - amount;
  let low = bal;
  for (const t of sorted.filter((t) => t.day > day)) { bal += signedFor(t, accountId); low = Math.min(low, bal); }
  return low;
}
