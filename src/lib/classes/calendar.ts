/**
 * Lịch học chỉ hiện lớp có từ ngần này buổi trở lên (lớp ≤ 10 buổi, VD lớp test đầu vào, không hiện).
 * Lớp học theo buổi (1-1, không đặt số buổi) vẫn hiện. Đổi ngưỡng ở đây.
 */
export const CALENDAR_MIN_SESSIONS = 11;

export const calendarClassWhere = { OR: [{ totalSessions: null }, { totalSessions: { gte: CALENDAR_MIN_SESSIONS } }] };