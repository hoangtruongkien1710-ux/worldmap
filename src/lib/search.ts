import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";

/** Bảng và cột được phép tìm không dấu (danh sách cố định, không lấy từ người dùng). */
const TABLES = {
  Student: ["fullName", "parentName"],
  Lead: ["studentName", "parentName"],
  Class: ["name"],
  Employee: ["fullName", "position"],
} as const;
type Table = keyof typeof TABLES;

/** Tắt khi database không có extension unaccent (phát hiện ở lần tìm đầu tiên). */
let hasUnaccent = true;

/**
 * Tìm không dấu, không phân biệt hoa thường (gõ "nguyen" ra "Nguyễn", "đ" ≈ "d").
 * Trả về id các dòng khớp để ghép vào điều kiện Prisma: `{ id: { in: ids } }`.
 */
export async function unaccentIds(table: Table, q: string): Promise<string[]> {
  const term = q.trim();
  if (!term) return [];
  const like = `%${term.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
  const query = (accentless: boolean) => {
    const f = (x: Prisma.Sql) => (accentless ? Prisma.sql`unaccent(${x})` : x);
    const cond = Prisma.join(TABLES[table].map((c) => Prisma.sql`${f(Prisma.sql`lower(coalesce(${Prisma.raw(`"${c}"`)}, ''))`)} LIKE ${f(Prisma.sql`lower(${like})`)}`), " OR ");
    return db.$queryRaw<{ id: string }[]>`SELECT id FROM ${Prisma.raw(`"${table}"`)} WHERE ${cond} LIMIT 2000`;
  };
  if (hasUnaccent) {
    try {
      return (await query(true)).map((r) => r.id);
    } catch (e) {
      // Database không có extension unaccent (VD dịch vụ không cho tạo): tìm có dấu, không bỏ dấu.
      if (!/unaccent/i.test(String(e))) throw e;
      hasUnaccent = false;
      console.warn("[search] Thiếu extension unaccent – chuyển sang tìm có dấu.");
    }
  }
  return (await query(false)).map((r) => r.id);
}