import { describe, expect, it } from "vitest";
import { DEFAULT_HOLIDAYS_TEXT, parseHolidays } from "./holidays";
import { endWithCancels } from "./extend";

describe("ngày nghỉ lễ", () => {
  it("đọc ngày lẻ và khoảng ngày", () => {
    const r = parseHolidays("01/01/2027 Tết Dương lịch\n04/02/2027-06/02/2027 Tết");
    expect(r.errors).toEqual([]);
    expect(r.days.map((d) => d.date)).toEqual(["2027-01-01", "2027-02-04", "2027-02-05", "2027-02-06"]);
  });
  it("báo lỗi dòng sai, ngày không có thật, khoảng ngược", () => {
    expect(parseHolidays("Tết").errors).toHaveLength(1);
    expect(parseHolidays("30/02/2027 Sai ngày").errors).toHaveLength(1);
    expect(parseHolidays("10/02/2027-04/02/2027 Ngược").errors[0]).toMatch(/trước ngày bắt đầu/);
  });
  it("lịch mặc định 2027 hợp lệ, có mùng 1 Tết 06/02/2027", () => {
    const r = parseHolidays(DEFAULT_HOLIDAYS_TEXT);
    expect(r.errors).toEqual([]);
    expect(r.days.some((d) => d.date === "2027-02-06")).toBe(true);
  });
  it("lớp T7 qua Tết: buổi rơi vào ngày nghỉ không tính, ngày kết thúc lùi 1 tuần", () => {
    const rules = [{ weekday: 6, startTime: "08:00", endTime: "09:30", validFrom: "2027-01-02", validTo: null }];
    const normal = endWithCancels(rules, "2027-01-02", 6, new Set());
    const tet = endWithCancels(rules, "2027-01-02", 6, new Set(), new Set(["2027-02-06"]));
    expect(normal).toBe("2027-02-06");
    expect(tet).toBe("2027-02-13");
  });
});
