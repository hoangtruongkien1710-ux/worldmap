import { describe, expect, it } from "vitest";
import { endWithCancels, monthsBetween, sessionKey } from "./extend";

const monWed = [
  { weekday: 1, startTime: "18:00", endTime: "19:30", validFrom: "2027-01-04" },
  { weekday: 3, startTime: "18:00", endTime: "19:30", validFrom: "2027-01-04" },
];

describe("endWithCancels", () => {
  it("24 buổi T2, T4 khai giảng 04/01/2027 kết thúc 24/03/2027", () => {
    expect(endWithCancels(monWed, "2027-01-04", 24, new Set())).toBe("2027-03-24");
  });

  it("cho nghỉ 1 buổi thì kéo thêm 1 buổi (sang T2 29/03)", () => {
    expect(endWithCancels(monWed, "2027-01-04", 24, new Set([sessionKey("2027-01-06", "18:00")]))).toBe("2027-03-29");
  });

  it("nghỉ 2 buổi liên tiếp, kể cả buổi cuối, kéo thêm đúng 2 buổi", () => {
    const off = new Set([sessionKey("2027-03-22", "18:00"), sessionKey("2027-03-24", "18:00")]);
    expect(endWithCancels(monWed, "2027-01-04", 24, off)).toBe("2027-03-31");
  });

  it("buổi nghỉ không khớp giờ lịch (buổi bù) không làm lệch", () => {
    expect(endWithCancels(monWed, "2027-01-04", 24, new Set([sessionKey("2027-01-09", "09:00")]))).toBe("2027-03-24");
  });

  it("đổi lịch giữa chừng vẫn đếm đúng", () => {
    const rules = [
      { weekday: 1, startTime: "18:00", endTime: "19:30", validFrom: "2027-01-04", validTo: "2027-01-31" },
      { weekday: 5, startTime: "18:00", endTime: "19:30", validFrom: "2027-02-01" },
    ];
    // T2 04,11,18,25/01 = 4 buổi, rồi T6 05/02, 12/02 → buổi thứ 6 là 12/02.
    expect(endWithCancels(rules, "2027-01-04", 6, new Set())).toBe("2027-02-12");
  });

  it("không có lịch hoặc số buổi 0 thì null", () => {
    expect(endWithCancels([], "2027-01-04", 10, new Set())).toBeNull();
    expect(endWithCancels(monWed, "2027-01-04", 0, new Set())).toBeNull();
  });
});

describe("monthsBetween", () => {
  it("04/01 → 24/03 khoảng 2,5 tháng", () => expect(monthsBetween("2027-01-04", "2027-03-24")).toBe(2.5));
});