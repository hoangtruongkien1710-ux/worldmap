import { describe, expect, it } from "vitest";
import { proRataFee } from "./prorata";

describe("học phí theo buổi còn lại", () => {
  it("vào lớp đã học 12/30 buổi: tính 18/30, làm tròn nghìn", () => expect(proRataFee(3_715_000, 18, 30)).toBe(2_229_000));
  it("vào từ đầu: giữ nguyên", () => expect(proRataFee(3_715_000, 30, 30)).toBe(3_715_000));
  it("lớp không có số buổi cố định: giữ nguyên", () => expect(proRataFee(3_715_000, 5, 0)).toBe(3_715_000));
});
