import type { ReadCell } from "@/lib/xlsx-read";
import { norm } from "@/lib/accounting/payroll";
import { LEAD_STATUS, STATUS_LABEL, type LeadStatusKey } from "./constants";
import { nameError } from "@/lib/validate";

/** Chuẩn hóa số điện thoại VN: bỏ khoảng trắng/dấu, +84 → 0. Trả null nếu không đúng dạng 10–11 số bắt đầu bằng 0. */
export function normPhone(v: unknown): string | null {
  let s = String(v ?? "").replace(/[\s.\-()]/g, "");
  if (!s) return null;
  if (/^\+?84\d{8,10}$/.test(s)) s = "0" + s.replace(/^\+?84/, "");
  else if (/^[1-9]\d{8,9}$/.test(s)) s = "0" + s; // Excel làm rơi số 0 đầu
  return /^0\d{9,10}$/.test(s) ? s : null;
}

const pad = (n: number) => String(n).padStart(2, "0");
/** Ngày từ số serial Excel, "dd/mm/yyyy", "dd-mm-yyyy" hoặc "yyyy-mm-dd" (bỏ phần giờ). Sai thì trả null. */
export function parseDay(v: ReadCell | undefined): string | null {
  if (v === null || v === undefined || v === "") return null;
  if (typeof v === "number") {
    if (v < 20_000 || v > 80_000) return null;
    return new Date(Math.round((Math.floor(v) - 25569) * 86_400_000)).toISOString().slice(0, 10);
  }
  const s = String(v).trim();
  let m = /^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4})/.exec(s);
  if (m) return valid(+m[3], +m[2], +m[1]);
  m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s);
  return m ? valid(+m[1], +m[2], +m[3]) : null;
}
function valid(y: number, mo: number, d: number) {
  const dt = new Date(Date.UTC(y, mo - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d ? `${y}-${pad(mo)}-${pad(d)}` : null;
}

/** Tên cột (đã chuẩn hóa không dấu) → trường. Nhận cả tên viết tắt SĐT và tên dài. */
const HEADERS: Record<string, string[]> = {
  seq: ["stt", "so thu tu"],
  receivedAt: ["ngay dang ky", "ngay tiep nhan", "dau thoi gian", "thoi gian", "ngay"],
  studentName: ["ho ten hoc sinh", "ho va ten hoc sinh", "ten hoc sinh", "hoc sinh"],
  birthDate: ["ngay sinh", "ngay sinh ngay thang nam"],
  gender: ["gioi tinh"],
  school: ["truong dang hoc", "truong"],
  address: ["dia chi", "dia chi hien tai"],
  studentPhone: ["sdt hoc sinh", "sdt hs", "so dien thoai hoc sinh", "dien thoai hoc sinh"],
  parentName: ["ho ten phu huynh", "ho va ten phu huynh", "phu huynh lien he", "phu huynh"],
  parentRelation: ["quan he", "quan he voi hoc sinh"],
  parentPhone: ["sdt phu huynh", "sdt ph", "so dien thoai phu huynh", "dien thoai phu huynh"],
  interest: ["khoa hoc quan tam", "khoa quan tam", "khoa hoc"],
  source: ["nguon dang ky", "nguon"],
  sale: ["sale phu trach", "sale"],
  status: ["trang thai"],
  need: ["nhu cau ket qua tu van", "nhu cau"],
  nextAction: ["viec can lam tiep"],
  note: ["ghi chu"],
};

export type ParsedLead = {
  line: number; // số dòng trong file (1 = dòng đầu)
  seq: number | null;
  receivedAt: string | null;
  studentName: string;
  birthDate: string | null;
  gender: string | null;
  school: string | null;
  address: string | null;
  studentPhone: string | null;
  parentName: string | null;
  parentRelation: string | null;
  parentPhone: string | null;
  interest: string | null;
  source: string | null;
  saleName: string | null; // tên sale ghi trong file (nếu admin đã chia sẵn)
  status: LeadStatusKey | null;
  need: string | null;
  nextAction: string | null;
  note: string | null;
  errors: string[];
  warnings: string[];
};
export type ParsedLeads = { rows: ParsedLead[]; warnings: string[] };

const STATUS_BY_LABEL = new Map(LEAD_STATUS.map((k) => [norm(STATUS_LABEL[k]), k] as const));
const txt = (v: ReadCell | undefined) => { const s = String(v ?? "").trim().replace(/\s+/g, " "); return s || null; };

export function parseLeads(sheetRows: ReadCell[][]): ParsedLeads {
  const colsOf = (r: ReadCell[] | undefined) => {
    const col: Record<string, number> = {};
    (r ?? []).forEach((c, i) => {
      const h = norm(c);
      for (const [k, names] of Object.entries(HEADERS)) if (col[k] === undefined && names.includes(h)) col[k] = i;
    });
    return col;
  };
  let hi = -1;
  for (let i = 0; i < Math.min(sheetRows.length, 15); i++) {
    const c = colsOf(sheetRows[i]);
    if (c.studentName !== undefined && Object.keys(c).length >= 3) { hi = i; break; }
  }
  if (hi < 0) return { rows: [], warnings: ["Không thấy dòng tiêu đề có cột “Họ tên học sinh”. Hãy dùng đúng file mẫu."] };
  const col = colsOf(sheetRows[hi]);
  const warnings: string[] = [];
  if (col.parentPhone === undefined && col.studentPhone === undefined) warnings.push("File không có cột SĐT nào (SĐT học sinh / SĐT phụ huynh).");
  const at = (r: ReadCell[], k: string) => (col[k] === undefined ? undefined : r[col[k]]);
  const rows: ParsedLead[] = [];
  for (let i = hi + 1; i < sheetRows.length; i++) {
    const r = sheetRows[i] ?? [];
    if (r.every((c) => c === null || c === "")) continue;
    const errors: string[] = [], rowWarn: string[] = [];
    const studentName = txt(at(r, "studentName")) ?? "";
    if (!studentName) errors.push("Thiếu họ tên học sinh.");
    else { const e = nameError(studentName, "Họ tên học sinh"); if (e) errors.push(e); }
    { const p = txt(at(r, "parentName")); const e = p ? nameError(p, "Họ tên phụ huynh") : null; if (e) errors.push(e); }
    const phone = (k: string, label: string) => {
      const raw = txt(at(r, k));
      if (!raw) return null;
      const p = normPhone(raw);
      if (!p) rowWarn.push(`${label} “${raw}” không hợp lệ, bỏ qua số này.`);
      return p;
    };
    const studentPhone = phone("studentPhone", "SĐT học sinh");
    const parentPhone = phone("parentPhone", "SĐT phụ huynh");
    if (!studentPhone && !parentPhone) rowWarn.push("Chưa có SĐT hợp lệ nào, sale không gọi được và không lọc trùng được.");
    const rawDate = at(r, "receivedAt");
    const receivedAt = parseDay(rawDate);
    if (rawDate !== null && rawDate !== undefined && rawDate !== "" && !receivedAt) rowWarn.push(`Ngày đăng ký “${rawDate}” không đọc được, lấy ngày nhập.`);
    const rawBirth = at(r, "birthDate");
    const birthDate = parseDay(rawBirth);
    if (rawBirth !== null && rawBirth !== undefined && rawBirth !== "" && !birthDate) rowWarn.push(`Ngày sinh “${rawBirth}” không đọc được.`);
    const rawStatus = txt(at(r, "status"));
    let status: LeadStatusKey | null = null;
    if (rawStatus) { status = STATUS_BY_LABEL.get(norm(rawStatus)) ?? null; if (!status) rowWarn.push(`Trạng thái “${rawStatus}” không có trong danh sách, để “Mới tiếp nhận”.`); }
    const seqRaw = at(r, "seq");
    const seq = typeof seqRaw === "number" && Number.isInteger(seqRaw) && seqRaw > 0 ? seqRaw : null;
    rows.push({
      line: i + 1, seq, receivedAt, studentName, birthDate, gender: txt(at(r, "gender")), school: txt(at(r, "school")), address: txt(at(r, "address")),
      studentPhone, parentPhone, parentName: txt(at(r, "parentName")), parentRelation: txt(at(r, "parentRelation")), interest: txt(at(r, "interest")),
      source: txt(at(r, "source")), saleName: txt(at(r, "sale")), status, need: txt(at(r, "need")), nextAction: txt(at(r, "nextAction")), note: txt(at(r, "note")),
      errors, warnings: rowWarn,
    });
  }
  if (rows.length === 0) warnings.push("Không có dòng học viên nào dưới dòng tiêu đề.");
  return { rows, warnings };
}

/** Số thứ tự cuối cùng của từng dòng: dùng STT trong file nếu đủ và không trùng, không thì đánh theo thứ tự dòng. */
export function assignSeq(rows: { seq: number | null }[]): number[] {
  const own = rows.map((r) => r.seq);
  if (own.every((n) => n !== null) && new Set(own).size === own.length) return own as number[];
  return rows.map((_, i) => i + 1);
}

export type Range = { from: number; to: number; saleId: string };
/** Kiểm tra các dải STT chia data: sai khoảng, chồng nhau. Trả danh sách lỗi (rỗng = hợp lệ). */
export function checkRanges(ranges: Range[], maxSeq: number): string[] {
  const errs: string[] = [];
  const sorted = ranges.map((r, i) => ({ ...r, i })).sort((a, b) => a.from - b.from);
  for (const r of ranges) {
    if (!Number.isInteger(r.from) || !Number.isInteger(r.to) || r.from < 1) errs.push("STT phải là số nguyên từ 1.");
    else if (r.to < r.from) errs.push(`Dải ${r.from}–${r.to}: “Đến” phải lớn hơn hoặc bằng “Từ”.`);
    else if (r.to > maxSeq) errs.push(`Dải ${r.from}–${r.to} vượt quá STT lớn nhất của đợt (${maxSeq}).`);
  }
  for (let k = 1; k < sorted.length; k++) if (sorted[k].from <= sorted[k - 1].to) errs.push(`Dải ${sorted[k - 1].from}–${sorted[k - 1].to} và ${sorted[k].from}–${sorted[k].to} chồng nhau.`);
  return [...new Set(errs)];
}
