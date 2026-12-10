import { describe, expect, it } from "vitest";
import { nameError, passwordError } from "./validate";

describe("nameError", () => {
  it("nhận tên hợp lệ", () => expect(nameError("Nguyễn Văn An")).toBeNull());
  it("chặn quá 40 ký tự", () => expect(nameError("a".repeat(41))).toMatch(/40/));
  it("nhận đúng 40 ký tự", () => expect(nameError("a".repeat(40))).toBeNull());
  it("chặn 2 dấu cách liền nhau", () => expect(nameError("Nguyễn  An")).toMatch(/2 dấu cách/));
});

describe("passwordError", () => {
  it("nhận mật khẩu hợp lệ", () => expect(passwordError("Worldmap@2026")).toBeNull());
  it("chặn dấu cách", () => expect(passwordError("abc def123")).toMatch(/dấu cách/));
  it("chặn quá ngắn", () => expect(passwordError("abc")).toMatch(/8/));
});
