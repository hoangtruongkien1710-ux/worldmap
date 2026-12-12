import { addDays, monthOf, monthRange, shiftMonth } from "@/lib/dates";

export type DayRange = { from?: string; to?: string };
const ISO = /^\d{4}-\d{2}-\d{2}$/;

/** Đọc khoảng ngày chốt từ URL (tu, den). Ngày sai định dạng bị bỏ qua; nếu đảo ngược thì đổi chỗ. */
export function readRange(tu?: string, den?: string): DayRange {
  let from = tu && ISO.test(tu) ? tu : undefined;
  let to = den && ISO.test(den) ? den : undefined;
  if (from && to && from > to) [from, to] = [to, from];
  return { from, to };
}

/** Các lựa chọn nhanh theo ngày chốt, tính từ hôm nay (giờ VN). */
export function quickRanges(today: string): { key: string; label: string; from: string; to: string }[] {
  const m = monthOf(today), prev = monthRange(shiftMonth(m, -1));
  return [
    { key: "7n", label: "7 ngày qua", from: addDays(today, -6), to: today },
    { key: "30n", label: "30 ngày qua", from: addDays(today, -29), to: today },
    { key: "thang", label: "Tháng này", from: monthRange(m).from, to: today },
    { key: "truoc", label: "Tháng trước", from: prev.from, to: prev.to },
  ];
}