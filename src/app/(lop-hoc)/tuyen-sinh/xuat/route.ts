import { unaccentIds } from "@/lib/search";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { canLead, LEAD_HEAD } from "@/lib/leads/export";
import { LEAD_STATUS, STATUS_LABEL, type LeadStatusKey } from "@/lib/leads/constants";
import { todayVN } from "@/lib/dates";
import { xlsxResponse } from "@/lib/xlsx";

const d = (x: Date | null) => (x ? x.toISOString().slice(0, 10) : "");

/** Xuất danh sách data đăng ký theo bộ lọc đang xem. */
export async function GET(req: Request) {
  if (!(await canLead("lead.manage"))) return new Response("Không có quyền", { status: 403 });
  const p = new URL(req.url).searchParams;
  const q = p.get("q")?.trim(), sale = p.get("sale"), tt = p.get("tt"), dot = p.get("dot");
  const qIds = q ? await unaccentIds("Lead", q) : [];
  const where: Prisma.LeadWhereInput = {
    ...(sale === "chua" ? { assignedToId: null } : sale ? { assignedToId: sale } : {}),
    ...(tt && (LEAD_STATUS as readonly string[]).includes(tt) ? { status: tt as LeadStatusKey } : {}),
    ...(dot ? { batchId: dot } : {}),
    ...(q ? { OR: [{ studentName: { contains: q, mode: "insensitive" } }, { studentPhone: { contains: q } }, { parentPhone: { contains: q } }, { code: { contains: q, mode: "insensitive" } }, { id: { in: qIds } }] } : {}),
  };
  const leads = await db.lead.findMany({
    where, orderBy: [{ batch: { importedAt: "desc" } }, { seq: "asc" }],
    include: { assignedTo: true, batch: { include: { importedBy: true } }, waitlist: { where: { status: { not: "CANCELLED" } }, include: { course: true, class: true } } },
  });
  const head = [...LEAD_HEAD.slice(0, 13), "Sale phụ trách", "Trạng thái", "Việc cần làm tiếp", "Ghi chú", "Khóa đã chốt", "Lớp đã vào", "Mã hồ sơ", "Đợt nhập", "Thời gian nhập", "Tài khoản nhập"];
  const rows = leads.map((l) => [l.seq || "", d(l.receivedAt), l.studentName, d(l.birthDate), l.gender ?? "", l.school ?? "", l.address ?? "", l.studentPhone ?? "", l.parentName ?? "", l.parentRelation ?? "", l.parentPhone ?? "", l.interestText ?? "", l.source,
    l.assignedTo ? l.assignedTo.shortName ?? l.assignedTo.fullName : "", STATUS_LABEL[l.status], l.nextAction ?? "", l.note ?? "", l.waitlist.map((w) => w.course.code).join(", "), l.waitlist.map((w) => w.class?.code).filter(Boolean).join(", "), l.code,
    l.batch?.source ?? "", l.batch ? l.batch.importedAt.toISOString().slice(0, 16).replace("T", " ") : "", l.batch?.importedBy.fullName ?? ""]);
  return xlsxResponse(`data-dang-ky-${todayVN()}.xlsx`, [{ name: "Data đăng ký", rows: [head, ...rows], headerRows: [1], freeze: 1, widths: [6, 12, 24, 12, 10, 20, 24, 14, 22, 10, 14, 18, 14, 14, 16, 22, 22, 14, 14, 10, 24, 16, 18] }]);
}
