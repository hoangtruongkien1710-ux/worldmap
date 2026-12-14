import { describe, expect, it } from "vitest";
import { fieldMax, nameError, passwordError, phoneError } from "./validate";

describe("nameError", () => {
  it("nhận tên hợp lệ", () => expect(nameError("Nguyễn Văn An")).toBeNull());
  it("chặn quá 40 ký tự", () => expect(nameError("a".repeat(41))).toMatch(/40/));
  it("nhận đúng 40 ký tự", () => expect(nameError("a".repeat(40))).toBeNull());
  it("chặn 2 dấu cách liền nhau", () => expect(nameError("Nguyễn  An")).toMatch(/2 dấu cách/));
  it("chặn emoji, số", () => { expect(nameError("Bé Na 🌸")).toMatch(/chữ cái/); expect(nameError("An 2")).toMatch(/chữ cái/); });
  it("nhận tên có dấu chấm, gạch nối, nháy", () => { expect(nameError("Nguyễn Thị A.")).toBeNull(); expect(nameError("Jean-Paul O'Brien")).toBeNull(); });
});

describe("passwordError", () => {
  it("nhận mật khẩu hợp lệ", () => expect(passwordError("Worldmap@2026")).toBeNull());
  it("chặn dấu cách", () => expect(passwordError("abc def123")).toMatch(/dấu cách/));
  it("chặn quá ngắn", () => expect(passwordError("abc")).toMatch(/8/));
});

describe("fieldMax", () => {
  it("ghi chú, lý do tối đa 200; ghi chú từng học viên note_<id> cũng 200", () => {
    expect(fieldMax("note")).toBe(200);
    expect(fieldMax("cancelReason")).toBe(200);
    expect(fieldMax("note_cmx123")).toBe(200);
  });
  it("ô chưa khai báo trả undefined (dùng mặc định)", () => expect(fieldMax("abcxyz")).toBeUndefined());
});

describe("phoneError", () => {
  it("nhận số VN thường gặp", () => {
    expect(phoneError("0912345678")).toBeNull();
    expect(phoneError("0912 345 678")).toBeNull();
    expect(phoneError("+84 912.345.678")).toBeNull();
    expect(phoneError("")).toBeNull();
  });
  it("chặn chữ và độ dài sai", () => {
    expect(phoneError("09123abc")).toContain("chỉ gồm chữ số");
    expect(phoneError("0912")).toContain("8–15");
    expect(phoneError("0912345678901234")).toContain("8–15");
  });
});