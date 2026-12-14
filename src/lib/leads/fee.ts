/** Học phí chốt bất thường so với giá khóa: 0đ hoặc trên 2 lần giá niêm yết (dễ gõ thừa số 0). */
export function feeWarning(fee: number, listed: number): string | null {
  if (fee === 0) return "Học phí chốt đang là 0đ.";
  if (listed > 0 && fee > listed * 2) return `Học phí chốt ${fee.toLocaleString("vi-VN")}đ gấp hơn 2 lần giá khóa ${listed.toLocaleString("vi-VN")}đ (có gõ thừa số 0?).`;
  return null;
}
