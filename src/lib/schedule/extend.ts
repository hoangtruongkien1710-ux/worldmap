import { addDays } from "../dates";
import { planSessions, type ScheduleRule } from "./generate";

/** Khóa nhận diện một buổi theo lịch: ngày + giờ bắt đầu. */
export const sessionKey = (date: string, startTime: string) => `${date} ${startTime}`;

/**
 * Ngày học của buổi thứ `total` theo lịch cố định, BỎ QUA các buổi đã cho nghỉ (`cancelled`):
 * cho nghỉ 1 buổi thì lớp tự kéo thêm 1 buổi sau buổi cuối để đủ số buổi.
 * Hàm thuần, không đụng database. Trả null nếu không có lịch.
 */
export function endWithCancels(rules: ScheduleRule[], classStart: string, total: number, cancelled: Set<string>, holidays?: Set<string>): string | null {
  if (total <= 0 || rules.length === 0) return null;
  let n = 0;
  let from = classStart;
  for (let chunk = 0; chunk < 10; chunk++) {
    const to = addDays(from, 365);
    for (const p of planSessions(rules, { from, to }, classStart)) {
      if (cancelled.has(sessionKey(p.date, p.startTime)) || holidays?.has(p.date)) continue; // ngày nghỉ lễ không tính buổi
      if (++n === total) return p.date;
    }
    from = addDays(to, 1);
  }
  return null;
}

/** Số tháng (làm tròn 0,5) giữa hai ngày yyyy-MM-dd. */
export function monthsBetween(from: string, to: string) {
  const days = (Date.parse(to) - Date.parse(from)) / 86400000 + 1;
  return Math.max(0.5, Math.round((days / 30.44) * 2) / 2);
}