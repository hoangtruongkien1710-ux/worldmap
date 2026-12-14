import { describe, expect, it } from "vitest";
import { lowestBalanceAfter } from "./cash";

const t = (day: string, type: "IN" | "OUT" | "TRANSFER", amount: number, accountId = "TM", toAccountId: string | null = null) => ({ day, type, amount, accountId, toAccountId });

describe("lowestBalanceAfter", () => {
  it("chi vượt số dư hiện có → âm", () => {
    expect(lowestBalanceAfter(50_500_000, [], "TM", "2026-12-14", 60_000_000)).toBe(-9_500_000);
  });
  it("chi vừa đủ → 0", () => {
    expect(lowestBalanceAfter(1_000, [t("2026-12-01", "IN", 500)], "TM", "2026-12-14", 1_500)).toBe(0);
  });
  it("chi lùi ngày làm âm ở ngày sau (đã có phiếu chi sau đó)", () => {
    const txns = [t("2026-12-01", "IN", 1_000), t("2026-12-10", "OUT", 900)];
    expect(lowestBalanceAfter(0, txns, "TM", "2026-12-05", 500)).toBe(-400);
  });
  it("tiền vào sau ngày chi không cứu được ngày chi", () => {
    expect(lowestBalanceAfter(0, [t("2026-12-20", "IN", 5_000)], "TM", "2026-12-14", 1_000)).toBe(-1_000);
  });
  it("chuyển khoản tính đúng chiều", () => {
    const txns = [t("2026-12-01", "TRANSFER", 2_000, "VCB", "TM")];
    expect(lowestBalanceAfter(0, txns, "TM", "2026-12-14", 1_500)).toBe(500);
    expect(lowestBalanceAfter(3_000, txns, "VCB", "2026-12-14", 1_500)).toBe(-500);
  });
});
