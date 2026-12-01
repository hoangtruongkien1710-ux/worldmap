import { describe, expect, it } from "vitest";
import { readFileSync } from "fs";
import { readXlsx } from "../xlsx-read";
import { checkWaitRows, readWaitSheet, type WaitCtx } from "./wait-import";

const ctx: WaitCtx = {
  courses: [
    { id: "c1", code: "HSK 1", name: "HSK 1", listedPrice: 3715000 },
    { id: "c2", code: "HSK 2", name: "HSK 2", listedPrice: 4286000 },
    { id: "c3", code: "HSK 3", name: "HSK 3", listedPrice: 5000000 },
    { id: "c4", code: "HSK 4", name: "HSK 4", listedPrice: 5429000 },
  ],
  phones: new Map([["0990101060", { code: "HS0001", sale: "Sale A" }]]),
  students: new Map(),
};

describe("nhập Excel học viên chờ lớp", () => {
  const f = "/mnt/project-files/tuyen-sinh/mock-sale-hoc-vien-cho-lop.xlsx";
  it("đọc và kiểm file mock", () => {
    let buf: Buffer;
    try { buf = readFileSync(f); } catch { return; }
    const sheets = readXlsx(new Uint8Array(buf));
    const { rows, error } = readWaitSheet(sheets[0].rows as never);
    expect(error).toBeUndefined();
    expect(rows.length).toBe(10);
    const r = checkWaitRows(rows, ctx);
    expect(r[0].errors).toEqual([]);                       // sạch
    expect(r[1].errors).toEqual([]);                       // tự chuẩn hóa
    expect(r[1].row.studentName).toBe("Lê Thị Hồng Nhung");
    expect(r[1].feeNum).toBe(3715000);
    expect(r[2].errors.some((e) => e.field === "parentPhone")).toBe(true);
    expect(r[3].errors.some((e) => e.field === "course")).toBe(true);
    expect(r[4].errors.some((e) => e.field === "course")).toBe(true);
    expect(r[5].errors.some((e) => e.field === "studentName")).toBe(true);
    expect(r[6].errors.length).toBeGreaterThan(0);          // trùng SĐT
    expect(r[7].warnings.length).toBeGreaterThan(0);        // học phí bất thường
    expect(r[9].feeNum).toBe(4286000);                      // trống → giá niêm yết
    expect(r.every((x) => [...x.errors, ...x.warnings].every((i) => i.hint))).toBe(true);
  });
});
