import type { ReadCell } from "@/lib/xlsx-read";
import { norm } from "@/lib/accounting/payroll";
import { normPhone, parseDay } from "./parse";
import { NAME_MAX } from "@/lib/validate";

/** Một dòng trong file “học viên chờ lớp” của sale (mọi ô là chữ để sửa được ngay trên màn xem trước). */
export type WaitRow = {
  id: number; studentName: string; birthDate: string; gender: string; school: string; studentPhone: string; parentName: string; parentRelation: string;
  parentPhone: string; course: string; fee: string; preferredTime: string; note: string; force: boolean;
};
export type Issue = { field: keyof WaitRow | "row"; msg: string; hint: string };
export type CheckedRow = { row: WaitRow; courseId: string | null; feeNum: number | null; errors: Issue[]; warnings: Issue[]; changes: string[] };
export type WaitCtx = {
  courses: { id: string; code: string; name: string; listedPrice: number }[];
  phones: Map<string, { code: string; sale: string | null }>;
  students: Map<string, { code: string; name: string }>;
};

export const WAIT_HEAD = ["STT", "Họ tên học sinh", "Ngày sinh", "Giới tính", "Trường đang học", "SĐT học sinh", "Họ tên phụ huynh", "Quan hệ", "SĐT phụ huynh", "Khóa học", "Học phí chốt", "Giờ học mong muốn", "Ghi chú"];

const HEADERS: Record<string, string[]> = {
  studentName: ["ho ten hoc sinh", "ho va ten hoc sinh", "ten hoc sinh", "hoc sinh", "ho ten"],
  birthDate: ["ngay sinh"], gender: ["gioi tinh"], school: ["truong dang hoc", "truong"],
  studentPhone: ["sdt hoc sinh", "sdt hs", "so dien thoai hoc sinh"], parentName: ["ho ten phu huynh", "phu huynh"],
  parentRelation: ["quan he"], parentPhone: ["sdt phu huynh", "sdt ph", "so dien thoai phu huynh"],
  course: ["khoa hoc", "khoa hoc chot", "khoa"], fee: ["hoc phi chot", "hoc phi", "dt"],
  preferredTime: ["gio hoc mong muon", "gio hoc"], note: ["ghi chu"],
};

const s = (v: ReadCell | undefined) => String(v ?? "").trim().replace(/\s+/g, " ");

/** Đọc sheet Excel thành các dòng thô (chưa kiểm tra). Ô ngày dạng số serial được đổi sang dd/mm/yyyy. */
export function readWaitSheet(sheet: ReadCell[][]): { rows: WaitRow[]; error?: string } {
  const colsOf = (r: ReadCell[] | undefined) => {
    const col: Record<string, number> = {};
    (r ?? []).forEach((c, i) => { const h = norm(c); for (const [k, names] of Object.entries(HEADERS)) if (col[k] === undefined && names.includes(h)) col[k] = i; });
    return col;
  };
  let hi = -1;
  for (let i = 0; i < Math.min(sheet.length, 15); i++) { const c = colsOf(sheet[i]); if (c.studentName !== undefined && Object.keys(c).length >= 3) { hi = i; break; } }
  if (hi < 0) return { rows: [], error: "Không thấy dòng tiêu đề có cột “Họ tên học sinh”. Hãy tải file mẫu và điền đúng các cột." };
  const col = colsOf(sheet[hi]);
  const rows: WaitRow[] = [];
  for (let i = hi + 1; i < sheet.length; i++) {
    const r = sheet[i] ?? [];
    if (r.every((c) => c === null || c === "")) continue;
    const at = (k: string) => (col[k] === undefined ? "" : s(r[col[k]]));
    const rawBirth = col.birthDate === undefined ? null : r[col.birthDate];
    const birth = typeof rawBirth === "number" ? parseDay(rawBirth) : null;
    rows.push({
      id: rows.length + 1, studentName: at("studentName"), birthDate: birth ? fmt(birth) : at("birthDate"), gender: at("gender"), school: at("school"),
      studentPhone: phoneText(r[col.studentPhone]), parentName: at("parentName"), parentRelation: at("parentRelation"), parentPhone: phoneText(r[col.parentPhone]),
      course: at("course"), fee: at("fee"), preferredTime: at("preferredTime"), note: at("note"), force: false,
    });
  }
  return rows.length ? { rows } : { rows, error: "Không có dòng học viên nào dưới dòng tiêu đề." };
}
// Excel hay làm rơi số 0 đầu khi ô là số: trả lại dạng chữ để bộ kiểm tra tự thêm số 0.
const phoneText = (v: ReadCell | undefined) => (typeof v === "number" ? String(Math.round(v)) : s(v));
const fmt = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
const cap = (t: string) => t.toLocaleLowerCase("vi").split(" ").map((w) => (w ? w[0].toLocaleUpperCase("vi") + w.slice(1) : w)).join(" ");
const squash = (t: unknown) => norm(t).replace(/ /g, "");

/** Kiểm tra và chuẩn hóa từng dòng. Lỗi (errors) chặn nhập; cảnh báo (warnings) chỉ nhắc. Mỗi vấn đề có “cách sửa”. */
export function checkWaitRows(input: WaitRow[], ctx: WaitCtx): CheckedRow[] {
  const seen = new Map<string, number>();
  return input.map((raw, idx) => {
    const row: WaitRow = { ...raw };
    const errors: Issue[] = [], warnings: Issue[] = [], changes: string[] = [];
    const err = (field: Issue["field"], msg: string, hint: string) => errors.push({ field, msg, hint });
    const warn = (field: Issue["field"], msg: string, hint: string) => warnings.push({ field, msg, hint });
    const put = (field: "studentName" | "parentName" | "school" | "preferredTime" | "note", label: string, fix?: (v: string) => string) => {
      const before = row[field].trim().replace(/\s+/g, " ");
      const after = fix ? fix(before) : before;
      if (after !== raw[field] && raw[field].trim() !== "" && after !== raw[field].trim()) changes.push(`${label}: “${raw[field]}” → “${after}”`);
      row[field] = after;
    };

    // Họ tên
    put("studentName", "Họ tên", cap);
    if (!row.studentName) err("studentName", "Thiếu họ tên học sinh.", "Gõ họ tên đầy đủ của học sinh vào ô Họ tên.");
    else if (row.studentName.length > NAME_MAX) err("studentName", `Họ tên dài quá ${NAME_MAX} ký tự.`, "Rút gọn họ tên hoặc đưa phần thừa sang cột Ghi chú.");
    put("parentName", "Phụ huynh", cap);
    if (row.parentName.length > NAME_MAX) err("parentName", `Tên phụ huynh dài quá ${NAME_MAX} ký tự.`, "Rút gọn tên phụ huynh."); put("school", "Trường"); put("preferredTime", "Giờ học"); put("note", "Ghi chú");

    // Số điện thoại
    const phone = (field: "studentPhone" | "parentPhone", label: string) => {
      const v = row[field].trim();
      if (!v) { row[field] = ""; return null; }
      const p = normPhone(v);
      if (!p) { err(field, `${label} “${v}” không đúng dạng.`, "SĐT Việt Nam gồm 10 số, bắt đầu bằng 0 (VD 0901234567). Xóa khoảng trắng, dấu chấm; số +84 đổi thành 0."); return null; }
      if (p !== v) changes.push(`${label}: “${v}” → ${p}`);
      row[field] = p;
      return p;
    };
    const sp = phone("studentPhone", "SĐT học sinh"), pp = phone("parentPhone", "SĐT phụ huynh");
    if (!sp && !pp && !errors.some((e) => e.field === "studentPhone" || e.field === "parentPhone")) err("row", "Chưa có SĐT nào.", "Điền ít nhất một SĐT (học sinh hoặc phụ huynh) để gọi và kiểm tra trùng.");
    if (sp && pp && sp === pp) warn("parentPhone", "SĐT học sinh và phụ huynh giống nhau.", "Nếu học sinh dùng chung số với phụ huynh, có thể xóa một ô.");

    // Ngày sinh
    if (row.birthDate.trim()) {
      const iso = parseDay(row.birthDate.trim());
      if (!iso) { warn("birthDate", `Ngày sinh “${row.birthDate}” không đọc được, sẽ để trống.`, "Gõ dạng ngày/tháng/năm, VD 25/12/2012."); }
      else if (iso > new Date().toISOString().slice(0, 10) || iso < "1940-01-01") { warn("birthDate", `Ngày sinh ${fmt(iso)} có vẻ sai.`, "Kiểm tra lại năm sinh."); row.birthDate = fmt(iso); }
      else { if (fmt(iso) !== row.birthDate.trim()) changes.push(`Ngày sinh: “${row.birthDate}” → ${fmt(iso)}`); row.birthDate = fmt(iso); }
    }

    // Giới tính, quan hệ
    const g = squash(row.gender);
    if (g) {
      const gv = ["nam", "male", "m"].includes(g) ? "Nam" : ["nu", "female", "f"].includes(g) ? "Nữ" : null;
      if (gv) { if (gv !== row.gender) changes.push(`Giới tính: “${row.gender}” → ${gv}`); row.gender = gv; }
      else { warn("gender", `Giới tính “${row.gender}” không nhận ra, sẽ để trống.`, "Chọn Nam hoặc Nữ."); row.gender = ""; }
    }
    const rl = squash(row.parentRelation);
    if (rl) {
      const rv = ["bo", "ba", "cha", "father", "dad"].includes(rl) ? "Cha" : ["me", "ma", "mother", "mom"].includes(rl) ? "Mẹ" : rl.includes("giamho") ? "Người giám hộ" : "Khác";
      if (rv !== row.parentRelation) changes.push(`Quan hệ: “${row.parentRelation}” → ${rv}`);
      row.parentRelation = rv;
    }

    // Khóa học
    let courseId: string | null = null, price = 0;
    const ct = row.course.trim();
    if (!ct) err("course", "Chưa chọn khóa học.", "Chọn khóa học ở cột Khóa học (danh sách xổ xuống).");
    else {
      const k = squash(ct);
      let hit = ctx.courses.filter((c) => squash(c.code) === k || squash(c.name) === k);
      if (hit.length === 0) hit = ctx.courses.filter((c) => k.length >= 3 && (squash(c.name).includes(k) || k.includes(squash(c.code))));
      if (hit.length === 1) {
        courseId = hit[0].id; price = hit[0].listedPrice;
        if (hit[0].code !== ct) changes.push(`Khóa học: “${ct}” → ${hit[0].code}`);
        row.course = hit[0].code;
      } else err("course", hit.length ? `Khóa “${ct}” khớp nhiều khóa.` : `Không tìm thấy khóa “${ct}”.`, "Chọn đúng khóa trong danh sách xổ xuống (xem mục Khóa học & lớp để biết các khóa đang có).");
    }

    // Học phí
    let feeNum: number | null = null;
    const ft = row.fee.trim();
    if (!ft) { if (courseId) { feeNum = price; row.fee = String(price); changes.push(`Học phí để trống: tự điền ${price.toLocaleString("vi-VN")} đ theo giá khóa`); } }
    else if (/tr|k\b/i.test(ft) && !/^[\d.,\s]+(đ|d|vnd)?$/i.test(ft)) err("fee", `Học phí “${ft}” không đọc được.`, "Gõ số tiền đầy đủ bằng chữ số, VD 3715000 hoặc 3.715.000.");
    else {
      const digits = ft.replace(/[^\d]/g, "");
      if (!digits) err("fee", `Học phí “${ft}” không phải số tiền.`, "Gõ số tiền bằng chữ số, VD 3715000.");
      else {
        feeNum = Number(digits);
        if (String(feeNum) !== ft) changes.push(`Học phí: “${ft}” → ${feeNum.toLocaleString("vi-VN")}`);
        row.fee = String(feeNum);
        if (price && feeNum < price * 0.3) warn("fee", `Học phí ${feeNum.toLocaleString("vi-VN")} đ thấp hơn nhiều so với giá khóa ${price.toLocaleString("vi-VN")} đ.`, "Kiểm tra lại có thiếu số 0 không; nếu là ưu đãi đúng thì bỏ qua cảnh báo.");
        else if (price && feeNum > price * 1.5) warn("fee", `Học phí ${feeNum.toLocaleString("vi-VN")} đ cao hơn nhiều so với giá khóa ${price.toLocaleString("vi-VN")} đ.`, "Kiểm tra lại có thừa số 0 không.");
      }
    }

    // Trùng
    for (const p of [sp, pp]) {
      if (!p) continue;
      const first = seen.get(p);
      const old = ctx.phones.get(p);
      if (first !== undefined && first !== idx) {
        const m = `SĐT ${p} trùng với dòng ${first + 1} trong file.`;
        row.force ? warn("row", m, "Bạn đã chọn vẫn thêm.") : err("row", m, "Xóa dòng trùng, hoặc tick “Vẫn thêm” nếu là hai học sinh khác nhau dùng chung số (anh chị em).");
      } else if (old) {
        const m = `SĐT ${p} đã có ở hồ sơ ${old.code}${old.sale ? ` (sale ${old.sale} phụ trách)` : ""}.`;
        row.force ? warn("row", m, "Bạn đã chọn vẫn thêm.") : err("row", m, "Mở hồ sơ cũ để kiểm tra. Nếu là học sinh mới (VD em của học sinh cũ) thì tick “Vẫn thêm”; nếu trùng thì xóa dòng này.");
      }
      if (first === undefined) seen.set(p, idx);
      const st = ctx.students.get(p);
      if (st) warn("row", `SĐT ${p} đã là của học viên ${st.code} (${st.name}).`, "Nếu là học viên cũ đăng ký thêm khóa, vẫn nhập được; chỉ cần chắc không phải trùng.");
    }
    return { row, courseId, feeNum, errors, warnings, changes };
  });
}
