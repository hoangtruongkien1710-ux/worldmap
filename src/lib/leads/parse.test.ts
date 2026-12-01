import { describe, expect, it } from "vitest";
import { xlsx } from "@/lib/xlsx";
import { readXlsx } from "@/lib/xlsx-read";
import { assignSeq, checkRanges, normPhone, parseDay, parseLeads } from "./parse";

const HEAD = ["Ngày đăng ký", "Họ tên học sinh", "SĐT học sinh", "Họ tên phụ huynh", "SĐT phụ huynh", "Khóa học quan tâm", "Nguồn đăng ký", "Sale phụ trách", "Trạng thái"];
const read = (rows: (string | number | null)[][]) => readXlsx(xlsx([{ name: "A", rows, headerRows: [2] }]))[0].rows;

describe("SĐT và ngày", () => {
  it("chuẩn hóa số điện thoại", () => {
    expect(normPhone("0912 345 678")).toBe("0912345678");
    expect(normPhone("+84912345678")).toBe("0912345678");
    expect(normPhone("912345678")).toBe("0912345678");
    expect(normPhone("09xx000001")).toBeNull();
    expect(normPhone("123")).toBeNull();
  });
  it("đọc ngày từ serial Excel và chuỗi", () => {
    expect(parseDay(46354)).toBe("2026-11-28");
    expect(parseDay("28/11/2026 10:00")).toBe("2026-11-28");
    expect(parseDay("2026-12-01")).toBe("2026-12-01");
    expect(parseDay("31/02/2026")).toBeNull();
    expect(parseDay("abc")).toBeNull();
  });
});

describe("đọc file data đăng ký", () => {
  it("tìm dòng tiêu đề dưới dòng tiêu đề nhóm, đọc đủ cột", () => {
    const p = parseLeads(read([["THEO DÕI"], ["Tiếp nhận", null, null], HEAD,
      [46354, "Nguyễn Minh Anh", "0912345678", "Nguyễn Thu Hương", "0987654321", "HSK 1", "Website", "Thủy", "Hẹn học thử"],
      [46355, "Trần Gia Bảo", null, "Trần Văn Nam", "09xx", "IELTS", null, null, "Linh tinh"]]));
    expect(p.rows).toHaveLength(2);
    expect(p.rows[0]).toMatchObject({ studentName: "Nguyễn Minh Anh", receivedAt: "2026-11-28", parentPhone: "0987654321", status: "TRIAL_BOOKED", saleName: "Thủy", interest: "HSK 1" });
    expect(p.rows[0].errors).toEqual([]);
    expect(p.rows[1].warnings.join(" ")).toMatch(/không hợp lệ/);
    expect(p.rows[1].warnings.join(" ")).toMatch(/Trạng thái/);
  });
  it("thiếu họ tên là lỗi, thiếu SĐT chỉ cảnh báo", () => {
    const p = parseLeads(read([HEAD, [46354, "", "0912345678", null, null, null, null, null, null], [46354, "An", null, null, null, null, null, null, null]]));
    expect(p.rows[0].errors.join(" ")).toMatch(/Thiếu họ tên/);
    expect(p.rows[1].errors).toEqual([]);
    expect(p.rows[1].warnings.join(" ")).toMatch(/SĐT hợp lệ/);
  });
  it("không có dòng tiêu đề thì báo", () => {
    expect(parseLeads([["a", "b"]]).warnings[0]).toMatch(/Họ tên học sinh/);
  });
});

describe("số thứ tự và dải chia data", () => {
  it("dùng STT trong file nếu đủ và không trùng, không thì đánh lại", () => {
    expect(assignSeq([{ seq: 5 }, { seq: 6 }])).toEqual([5, 6]);
    expect(assignSeq([{ seq: 1 }, { seq: null }, { seq: 3 }])).toEqual([1, 2, 3]);
    expect(assignSeq([{ seq: 1 }, { seq: 1 }])).toEqual([1, 2]);
  });
  it("kiểm tra dải chồng nhau và vượt phạm vi", () => {
    expect(checkRanges([{ from: 1, to: 30, saleId: "a" }, { from: 31, to: 60, saleId: "b" }], 60)).toEqual([]);
    expect(checkRanges([{ from: 1, to: 30, saleId: "a" }, { from: 25, to: 60, saleId: "b" }], 60).join(" ")).toMatch(/chồng nhau/);
    expect(checkRanges([{ from: 1, to: 99, saleId: "a" }], 60).join(" ")).toMatch(/vượt quá/);
    expect(checkRanges([{ from: 10, to: 5, saleId: "a" }], 60).join(" ")).toMatch(/lớn hơn/);
  });
});
