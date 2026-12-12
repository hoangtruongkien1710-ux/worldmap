import { describe, expect, it } from "vitest";
import { quickRanges, readRange } from "./range";

describe("readRange", () => {
  it("bỏ ngày sai định dạng, đổi chỗ khi đảo ngược", () => {
    expect(readRange("2026-12-01", "abc")).toEqual({ from: "2026-12-01", to: undefined });
    expect(readRange("2026-12-10", "2026-12-01")).toEqual({ from: "2026-12-01", to: "2026-12-10" });
    expect(readRange()).toEqual({ from: undefined, to: undefined });
  });
});

describe("quickRanges", () => {
  it("tính theo hôm nay", () => {
    const r = Object.fromEntries(quickRanges("2026-12-12").map((x) => [x.key, [x.from, x.to]]));
    expect(r["7n"]).toEqual(["2026-12-06", "2026-12-12"]);
    expect(r.thang).toEqual(["2026-12-01", "2026-12-12"]);
    expect(r.truoc).toEqual(["2026-11-01", "2026-11-30"]);
  });
  it("tháng trước qua năm", () => {
    expect(quickRanges("2027-01-05").find((x) => x.key === "truoc")).toMatchObject({ from: "2026-12-01", to: "2026-12-31" });
  });
});