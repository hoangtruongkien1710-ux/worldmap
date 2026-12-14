import { describe, expect, it } from "vitest";
import { feeWarning } from "./fee";

describe("feeWarning", () => {
  it("cảnh báo 0đ", () => expect(feeWarning(0, 3715000)).toMatch(/0đ/));
  it("cảnh báo gấp hơn 2 lần giá", () => expect(feeWarning(42860000, 4286000)).toMatch(/gấp hơn 2 lần/));
  it("giá giảm hoặc bằng giá khóa thì không cảnh báo", () => {
    expect(feeWarning(3500000, 3715000)).toBeNull();
    expect(feeWarning(3715000, 3715000)).toBeNull();
    expect(feeWarning(7430000, 3715000)).toBeNull();
  });
  it("khóa chưa có giá thì chỉ cảnh báo 0đ", () => expect(feeWarning(5000000, 0)).toBeNull());
});
