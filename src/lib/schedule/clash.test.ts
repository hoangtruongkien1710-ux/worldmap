import { describe, expect, it } from "vitest";
import { clashReason, findClashes, weeklyOverlap, type ClashItem } from "./clash";

const base: ClashItem = { id: "a", classId: "A", classCode: "LOP-A", date: "2027-01-04", startTime: "18:00", endTime: "19:30", roomId: 1, roomName: "P.101", teacherId: "t1", teacherName: "Cô Châu" };
const other = (o: Partial<ClashItem>): ClashItem => ({ ...base, id: "b", classId: "B", classCode: "LOP-B", roomId: 2, roomName: "P.202", teacherId: "t2", teacherName: "Thầy Huy", ...o });

describe("clashReason", () => {
  it("cùng phòng, giờ giao nhau → trùng phòng", () => {
    expect(clashReason(base, other({ roomId: 1, roomName: "P.101", startTime: "19:00", endTime: "20:30" }))).toBe("Trùng phòng P.101 với lớp LOP-B (19:00–20:30)");
  });
  it("cùng giáo viên → trùng giáo viên", () => {
    expect(clashReason(base, other({ teacherId: "t1", teacherName: "Cô Châu" }))).toContain("giáo viên Cô Châu");
  });
  it("giờ nối tiếp (19:30 bắt đầu) không tính là trùng", () => {
    expect(clashReason(base, other({ roomId: 1, startTime: "19:30", endTime: "21:00" }))).toBeNull();
  });
  it("khác ngày không trùng", () => {
    expect(clashReason(base, other({ roomId: 1, date: "2027-01-05" }))).toBeNull();
  });
  it("cùng lớp không tính", () => {
    expect(clashReason(base, { ...base, id: "c" })).toBeNull();
  });
  it("chưa có phòng / giáo viên thì không tính trùng", () => {
    expect(clashReason({ ...base, roomId: null, teacherId: null }, other({ roomId: null, teacherId: null }))).toBeNull();
  });
});

describe("findClashes", () => {
  it("đánh dấu cả hai buổi trùng nhau", () => {
    const items = [base, other({ roomId: 1 }), other({ id: "c", classId: "C", classCode: "LOP-C", date: "2027-01-06" })];
    const m = findClashes(items, items);
    expect([...m.keys()].sort()).toEqual(["a", "b"]);
  });
});
describe("weeklyOverlap", () => {
  const a = { rules: [{ weekday: 1, startTime: "18:00", endTime: "19:30" }], start: "2026-12-01", end: "2027-03-01" };
  it("cùng thứ, giờ giao nhau, cùng giai đoạn → trùng", () => {
    expect(weeklyOverlap(a, { rules: [{ weekday: 1, startTime: "19:00", endTime: "20:30" }], start: "2027-01-01", end: null })).toBe("T2 19:00–20:30");
  });
  it("khác thứ hoặc giờ nối tiếp → không trùng", () => {
    expect(weeklyOverlap(a, { rules: [{ weekday: 2, startTime: "18:00", endTime: "19:30" }], start: "2026-12-01", end: null })).toBeNull();
    expect(weeklyOverlap(a, { rules: [{ weekday: 1, startTime: "19:30", endTime: "21:00" }], start: "2026-12-01", end: null })).toBeNull();
  });
  it("giai đoạn học không giao nhau → không trùng", () => {
    expect(weeklyOverlap(a, { rules: [{ weekday: 1, startTime: "18:00", endTime: "19:30" }], start: "2027-03-02", end: null })).toBeNull();
  });
});