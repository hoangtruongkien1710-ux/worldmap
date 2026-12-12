/** Một buổi học cần so trùng: ngày cụ thể, giờ, phòng và giáo viên của lớp. */
export type ClashItem = {
  id: string; classId: string; classCode: string; date: string; startTime: string; endTime: string;
  roomId: number | null; roomName?: string | null; teacherId: string | null; teacherName?: string | null;
};

const overlap = (a: ClashItem, b: ClashItem) => a.date === b.date && a.startTime < b.endTime && b.startTime < a.endTime;

/** Lý do hai buổi của hai lớp khác nhau trùng nhau (cùng phòng / cùng giáo viên, cùng ngày, giờ giao nhau); null nếu không trùng. */
export function clashReason(a: ClashItem, b: ClashItem): string | null {
  if (a.classId === b.classId || !overlap(a, b)) return null;
  const why: string[] = [];
  if (a.roomId != null && a.roomId === b.roomId) why.push(`phòng ${b.roomName ?? a.roomName ?? ""}`.trim());
  if (a.teacherId && a.teacherId === b.teacherId) why.push(`giáo viên ${b.teacherName ?? a.teacherName ?? ""}`.trim());
  if (!why.length) return null;
  return `Trùng ${why.join(" và ")} với lớp ${b.classCode} (${b.startTime}–${b.endTime})`;
}

/** Với mỗi buổi trong `mine`, các buổi trùng trong `others` (bỏ qua chính nó). */
export function findClashes(mine: ClashItem[], others: ClashItem[]): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const a of mine) {
    for (const b of others) {
      if (a.id === b.id) continue;
      const r = clashReason(a, b);
      if (r) out.set(a.id, [...(out.get(a.id) ?? []), r]);
    }
  }
  return out;
}
/** Lịch tuần của một lớp trong giai đoạn [start, end] (end null = chưa định ngày kết thúc). */
export type WeeklyPlan = { rules: { weekday: number; startTime: string; endTime: string }[]; start: string; end: string | null };

const WD = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];

/** Hai lớp có buổi trùng giờ không (cùng thứ, giờ giao nhau, giai đoạn học giao nhau). Trả mô tả buổi trùng đầu tiên hoặc null. */
export function weeklyOverlap(a: WeeklyPlan, b: WeeklyPlan): string | null {
  const aEnd = a.end ?? "9999-12-31", bEnd = b.end ?? "9999-12-31";
  if (a.start > bEnd || b.start > aEnd) return null;
  for (const x of a.rules) for (const y of b.rules) {
    if (x.weekday === y.weekday && x.startTime < y.endTime && y.startTime < x.endTime) return `${WD[x.weekday]} ${y.startTime}–${y.endTime}`;
  }
  return null;
}