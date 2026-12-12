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

/**
 * Tìm không dấu, không phân biệt hoa thường (gõ "nguyen" ra "Nguyễn", "đ" ≈ "d").
 * Trả về id các dòng khớp để ghép vào điều kiện Prisma: `{ id: { in: ids } }`.
 */
export async function unaccentIds(table: Table, q: string): Promise<string[]> {
  const term = q.trim();
  if (!term) return [];
  const like = `%${term.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
  const cond = Prisma.join(TABLES[table].map((c) => Prisma.sql`unaccent(lower(coalesce(${Prisma.raw(`"${c}"`)}, ''))) LIKE unaccent(lower(${like}))`), " OR ");
  const rows = await db.$queryRaw<{ id: string }[]>`SELECT id FROM ${Prisma.raw(`"${table}"`)} WHERE ${cond} LIMIT 2000`;
  return rows.map((r) => r.id);
}