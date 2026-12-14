import { deflateRawSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { xlsx } from "./xlsx";
import { readXlsx } from "./xlsx-read";

/** Ghép file zip tối giản cho test (method 0 = không nén, 8 = deflate). */
function zip(files: { name: string; data: Buffer; method?: 0 | 8 }[]) {
  const parts: Buffer[] = [], central: Buffer[] = [];
  let offset = 0;
  for (const f of files) {
    const name = Buffer.from(f.name);
    const method = f.method ?? 0;
    const body = method === 8 ? deflateRawSync(f.data) : f.data;
    const head = Buffer.alloc(30);
    head.writeUInt32LE(0x04034b50, 0); head.writeUInt16LE(method, 8); head.writeUInt32LE(body.length, 18); head.writeUInt32LE(f.data.length, 22); head.writeUInt16LE(name.length, 26);
    const cen = Buffer.alloc(46);
    cen.writeUInt32LE(0x02014b50, 0); cen.writeUInt16LE(method, 10); cen.writeUInt32LE(body.length, 20); cen.writeUInt32LE(f.data.length, 24); cen.writeUInt16LE(name.length, 28); cen.writeUInt32LE(offset, 42);
    parts.push(head, name, body); central.push(cen, name);
    offset += 30 + name.length + body.length;
  }
  const size = central.reduce((s, c) => s + c.length, 0);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10); end.writeUInt32LE(size, 12); end.writeUInt32LE(offset, 16);
  return new Uint8Array(Buffer.concat([...parts, ...central, end]));
}

const WB = '<workbook><sheets><sheet name="S" r:id="rId1"/></sheets></workbook>';
const RELS = '<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/></Relationships>';
const sheet = (rows: string) => `<worksheet><sheetData>${rows}</sheetData></worksheet>`;
const book = (sheetXml: string, extra: { name: string; data: Buffer; method?: 0 | 8 }[] = []) =>
  zip([
    { name: "xl/workbook.xml", data: Buffer.from(WB) },
    { name: "xl/_rels/workbook.xml.rels", data: Buffer.from(RELS) },
    { name: "xl/worksheets/sheet1.xml", data: Buffer.from(sheetXml), method: 8 },
    ...extra,
  ]);

describe("readXlsx – an toàn khi nhận file", () => {
  it("đọc được file do app xuất ra", () => {
    const s = readXlsx(xlsx([{ name: "A", rows: [["Họ tên", "SĐT"], ["Nguyễn An", "0901234567"]] }]));
    expect(s[0].rows[1]).toEqual(["Nguyễn An", "0901234567"]);
  });
  it("đọc file nén deflate, công thức lấy giá trị đã tính", () => {
    const s = readXlsx(book(sheet('<row r="1"><c r="A1"><f>HYPERLINK("http://x")</f><v>5</v></c><c r="B1" t="inlineStr"><is><t>=cmd</t></is></c></row>')));
    expect(s[0].rows[0]).toEqual([5, "=cmd"]);
  });
  it("chặn file không phải xlsx (đổi đuôi)", () => {
    expect(() => readXlsx(new TextEncoder().encode("MZ\u0090 day la file exe doi duoi"))).toThrow(/Không phải file Excel/);
    expect(() => readXlsx(new TextEncoder().encode("Họ tên,SĐT\nAn,0901"))).toThrow(/Không phải file Excel/);
  });
  it("chặn file có macro (.xlsm đổi đuôi) hoặc file thực thi bên trong", () => {
    expect(() => readXlsx(book(sheet(""), [{ name: "xl/vbaProject.bin", data: Buffer.from("macro") }]))).toThrow(/macro/);
    expect(() => readXlsx(book(sheet(""), [{ name: "xl/embeddings/run.exe", data: Buffer.from("x") }]))).toThrow(/macro|thực thi/);
  });
  it("chặn zip bomb (giải nén ra quá lớn)", () => {
    const huge = Buffer.alloc(40 * 1024 * 1024, 0x20); // 40 MB khoảng trắng → nén còn vài chục KB
    expect(() => readXlsx(book(sheet(huge.toString())))).toThrow(/quá lớn/);
  });
  it("chặn file quá nhiều dòng", () => {
    expect(() => readXlsx(book(sheet('<row r="25000"><c r="A25000"><v>1</v></c></row>')))).toThrow(/quá nhiều dòng/);
  });
  it("file hỏng (cắt cụt) báo lỗi chứ không treo", () => {
    const ok = book(sheet('<row r="1"><c r="A1"><v>1</v></c></row>'));
    expect(() => readXlsx(ok.subarray(0, ok.length - 30))).toThrow();
  });
});
