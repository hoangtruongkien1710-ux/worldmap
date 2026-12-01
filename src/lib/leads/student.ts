import type { Lead, Prisma, PrismaClient } from "@prisma/client";
const norm = (s: unknown) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

type Tx = PrismaClient | Prisma.TransactionClient;

/** Học viên chỉ được tạo từ hồ sơ tuyển sinh: tìm hồ sơ học viên đã có (trùng tên + SĐT) hoặc tạo mới, rồi gắn vào hồ sơ. */
export async function ensureStudent(tx: Tx, l: Lead): Promise<string> {
  if (l.studentId) return l.studentId;
  const phones = [l.studentPhone, l.parentPhone].filter(Boolean) as string[];
  const cands = phones.length ? await tx.student.findMany({ where: { OR: [{ phone: { in: phones } }, { parentPhone: { in: phones } }] }, select: { id: true, fullName: true } }) : [];
  const same = cands.find((s) => norm(s.fullName) === norm(l.studentName));
  let id = same?.id;
  if (!id) {
    const branch = await tx.branch.findFirstOrThrow();
    const last = await tx.student.findFirst({ where: { code: { startsWith: "HV" } }, orderBy: { code: "desc" }, select: { code: true } });
    const code = `HV${String((last ? Number(last.code.slice(2)) : 0) + 1).padStart(4, "0")}`;
    id = (await tx.student.create({ data: { code, fullName: l.studentName, branchId: branch.id, school: l.school, phone: l.studentPhone, parentName: l.parentName, parentRelation: l.parentRelation, parentPhone: l.parentPhone, note: `Từ hồ sơ tuyển sinh ${l.code}` } })).id;
  }
  await tx.lead.update({ where: { id: l.id }, data: { studentId: id } });
  return id;
}
