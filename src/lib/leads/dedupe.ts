import { norm } from "../accounting/payroll";

/** Một người đã có (hồ sơ cũ hoặc dòng trước trong file). */
export type Person = { ref: string; name: string; phones: string[]; birth: string | null };
export type DupResult = { dup: Person | null; shared: Person | null };

/**
 * Trùng = cùng họ tên (không phân biệt dấu, hoa thường) VÀ (chung SĐT, hoặc cả hai không có SĐT mà cùng ngày sinh).
 * Chung SĐT nhưng khác tên (anh chị em dùng SĐT phụ huynh) → không trùng, trả `shared` để ghi chú.
 */
export function matchPerson(row: Omit<Person, "ref">, people: Person[]): DupResult {
  const name = norm(row.name);
  let shared: Person | null = null;
  for (const p of people) {
    const samePhone = row.phones.some((x) => p.phones.includes(x));
    const sameName = norm(p.name) === name;
    if (sameName && (samePhone || (!row.phones.length && !p.phones.length && row.birth === p.birth))) return { dup: p, shared: null };
    if (samePhone && !shared) shared = p;
  }
  return { dup: null, shared };
}
