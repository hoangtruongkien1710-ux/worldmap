import { describe, expect, it } from "vitest";
import { assertOpenDay, isLocked } from "./lock";

const fakeDb = (months: string[]) => ({ setting: { findUnique: async () => ({ value: months }) } }) as never;

describe("khóa sổ theo tháng", () => {
  it("chỉ chặn đúng tháng đã khóa", () => {
    expect(isLocked(["2026-11"], "2026-11-30")).toBe(true);
    expect(isLocked(["2026-11"], "2026-12-01")).toBe(false);
    expect(isLocked([], "2020-01-01")).toBe(false);
  });
  it("ghi lùi ngày vào tháng đã khóa bị chặn, tháng mở thì cho qua", async () => {
    await expect(assertOpenDay(fakeDb(["2020-01"]), "2020-01-01")).rejects.toThrow(/01\/2020 đã khóa sổ/);
    await expect(assertOpenDay(fakeDb(["2020-01"]), "2026-12-14")).resolves.toBeUndefined();
  });
  it("sửa chứng từ: kiểm cả ngày cũ lẫn ngày mới", async () => {
    await expect(assertOpenDay(fakeDb(["2026-11"]), "2026-12-01", "2026-11-28")).rejects.toThrow(/11\/2026/);
  });
});
