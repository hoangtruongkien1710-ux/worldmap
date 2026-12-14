"""Tạo 4 file Excel mẫu (dữ liệu ẢO) để nhập thử vào app:
  Data-dang-ky-mau-80-hoc-sinh.xlsx   – sạch, nhập được ngay (Tuyển sinh → Nhập Excel)
  Data-dang-ky-co-loi.xlsx            – có dòng lỗi/cảnh báo để xem app báo thế nào
  Bang-luong-12-2026-mau.xlsx         – sạch (Kế toán → Tiền lương → Nhập bảng lương từ Excel)
  Bang-luong-12-2026-co-loi.xlsx      – thiếu số, trùng người, số âm, ngày công 40, người lạ
Mọi tên, SĐT đều là giả (SĐT dạng 0900 / 0390 xxx xxx, không phải số thật).
Chạy: python qa/tao-mau-import.py <thư mục ra>
"""
import datetime as dt
import random
import sys
from pathlib import Path
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment

OUT = Path(sys.argv[1] if len(sys.argv) > 1 else "mau-import")
OUT.mkdir(parents=True, exist_ok=True)
R = random.Random(2026)
BOLD = Font(bold=True)
HEAD_FILL = PatternFill("solid", fgColor="DCE6F1")

HO = ["Nguyễn", "Trần", "Lê", "Phạm", "Hoàng", "Vũ", "Đặng", "Bùi", "Đỗ", "Ngô", "Dương", "Lý", "Trịnh", "Mai", "Đinh", "Phan", "Hà", "Tạ", "Cao", "Lương"]
DEM_NAM = ["Minh", "Đức", "Quang", "Gia", "Hoàng", "Văn", "Tuấn", "Bảo", "Anh", "Thành"]
DEM_NU = ["Thị", "Ngọc", "Thu", "Khánh", "Bảo", "Minh", "Thanh", "Phương", "Mỹ", "Hà"]
TEN_NAM = ["An", "Bình", "Khôi", "Phúc", "Huy", "Long", "Nam", "Kiên", "Tùng", "Đạt", "Hiếu", "Lâm", "Sơn", "Vinh", "Khang"]
TEN_NU = ["Anh", "Linh", "Ngọc", "Trang", "Hân", "My", "Chi", "Vy", "Thảo", "Nhi", "Hương", "Lan", "Mai", "Yến", "Châu"]
TRUONG = ["THCS Lê Lợi", "THCS Ngô Sĩ Liên", "THCS Trần Phú", "THPT Chuyên Bắc Giang", "THPT Giáp Hải", "THPT Ngô Sĩ Liên",
          "Tiểu học Hoàng Hoa Thám", "Đại học Nông Lâm Bắc Giang", "Cao đẳng Kỹ thuật Công nghiệp"]
DUONG = ["Hùng Vương", "Lê Lợi", "Nguyễn Văn Cừ", "Xương Giang", "Ngô Gia Tự", "Trần Nguyên Hãn", "Hoàng Văn Thụ"]
KHOA = ["HSK 1", "HSK 2", "HSK 3", "IELTS Foundation", "IELTS Mindset 1", "TOEIC 450+", "Tiếng Anh giao tiếp", "Tiếng Trung giao tiếp"]
NGUON = ["Facebook", "Zalo", "Website", "Giới thiệu", "TikTok", "Trực tiếp", "Điện thoại", "Hội thảo trường"]
GHI = ["", "", "", "Muốn học buổi tối", "Hỏi học phí, hẹn gọi lại", "Đã học thử 1 buổi", "Cần lớp cuối tuần", "Phụ huynh đón lúc 17h", ""]

LEAD_HEAD = ["STT", "Ngày đăng ký", "Họ tên học sinh", "Ngày sinh", "Giới tính", "Trường đang học", "Địa chỉ",
             "SĐT học sinh", "Họ tên phụ huynh", "Quan hệ", "SĐT phụ huynh", "Khóa học quan tâm", "Nguồn đăng ký", "Sale phụ trách", "Ghi chú"]


def fake_phone(prefix: str, i: int) -> str:
    return f"{prefix}{i:06d}"  # 0900xxxxxx / 0390xxxxxx: dãy giả, đủ 10 số


def person(i: int):
    nam = R.random() < 0.5
    ho = R.choice(HO)
    name = f"{ho} {R.choice(DEM_NAM if nam else DEM_NU)} {R.choice(TEN_NAM if nam else TEN_NU)}"
    return ho, name, "Nam" if nam else "Nữ"


def write_sheet(ws, head, rows, widths=None):
    ws.append(head)
    for c in ws[1]:
        c.font = BOLD; c.fill = HEAD_FILL; c.alignment = Alignment(wrap_text=True, vertical="center")
    for r in rows:
        ws.append(r)
    for i, w in enumerate(widths or [], 1):
        ws.column_dimensions[ws.cell(1, i).column_letter].width = w
    ws.freeze_panes = "A2"


def guide(wb, lines):
    ws = wb.create_sheet("Hướng dẫn")
    ws.column_dimensions["A"].width = 26; ws.column_dimensions["B"].width = 90
    for r in lines:
        ws.append(r)
        if len(r) == 1:
            ws.cell(ws.max_row, 1).font = BOLD


def date_cells(ws, cols):
    for col in cols:
        for c in ws[col][1:]:
            if isinstance(c.value, dt.datetime):
                c.number_format = "dd/mm/yyyy"


LEAD_GUIDE = [
    ["MẪU NHẬP DATA ĐĂNG KÝ – WorldMap EDU (dữ liệu ẢO để thử)"],
    [],
    ["Cột", "Quy tắc"],
    ["Họ tên học sinh", "BẮT BUỘC. Tối đa 40 ký tự; chỉ chữ (có dấu), dấu cách và . - ' ; không số, không emoji."],
    ["STT", "Không bắt buộc. Trống/trùng thì app tự đánh số tiếp. Dùng để chia data theo dải STT cho sale."],
    ["Ngày đăng ký, Ngày sinh", "Dạng ngày Excel hoặc chữ dd/mm/yyyy. Ngày không có thật (31/04) sẽ bị cảnh báo."],
    ["SĐT học sinh / phụ huynh", "10–11 số, bắt đầu bằng 0. App tự chuẩn hóa +84, dấu chấm, dấu cách, số mất 0 đầu."],
    ["Trùng", "Cùng họ tên + cùng SĐT với hồ sơ đã có → mặc định bỏ qua. Khác tên nhưng chung SĐT phụ huynh (anh chị em) → vẫn nhập, ghi chú “Chung SĐT với …”."],
    ["Khóa học quan tâm, Nguồn", "Chữ tự do, tối đa 200 ký tự."],
    ["Sale phụ trách", "Không bắt buộc. Ghi đúng “Tên ngắn” của tài khoản sale (Người dùng). Để trống thì chia sau ở “Đợt nhập & chia data”."],
    ["Ghi chú", "Tối đa 1.000 ký tự."],
    ["Dung lượng", "File .xlsx (Excel Workbook), tối đa 5 MB, tối đa 20.000 dòng. Không nhận file có macro (.xlsm)."],
    [],
    ["Cách nhập"],
    ["1", "Tuyển sinh → Data đăng ký (hoặc Đợt nhập & chia data) → Nhập Excel → chọn file, ghi Nguồn data của đợt."],
    ["2", "Bấm Xem trước: app kiểm từng dòng, chưa ghi gì. Kiểm số dòng hợp lệ / lỗi / trùng."],
    ["3", "Bấm Nhập data. Sau đó chia data cho sale theo dải STT."],
]


def lead_files():
    rows = []
    start = dt.datetime(2026, 12, 1)
    parents = {}
    for i in range(1, 81):
        ho, name, g = person(i)
        # 6 cặp anh chị em: dùng chung SĐT phụ huynh với một dòng trước
        sibling = i in (12, 25, 33, 47, 58, 71)
        if sibling:
            ref = i - R.randint(3, 9)
            pname, rel, pphone, ho = parents[ref]
            name = f"{ho} {R.choice(DEM_NU if g == 'Nữ' else DEM_NAM)} {R.choice(TEN_NU if g == 'Nữ' else TEN_NAM)}"
            note = f"Anh/chị/em của dòng STT {ref}"
        else:
            rel = R.choice(["Cha", "Mẹ"])
            pname = f"{ho} {R.choice(['Văn', 'Đức', 'Quang']) if rel == 'Cha' else R.choice(['Thị', 'Thu', 'Ngọc'])} {R.choice(TEN_NAM if rel == 'Cha' else TEN_NU)}"
            pphone = fake_phone("0900", i)
            note = R.choice(GHI)
        parents[i] = (pname, rel, pphone, ho)
        adult = R.random() < 0.15
        birth = dt.datetime(R.randint(2000, 2005) if adult else R.randint(2009, 2016), R.randint(1, 12), R.randint(1, 28))
        rows.append([i, start + dt.timedelta(days=R.randint(0, 13), hours=R.randint(8, 20)), name, birth, g,
                     R.choice(TRUONG), f"Số {R.randint(1, 200)} đường {R.choice(DUONG)}, TP. Bắc Giang",
                     fake_phone("0390", i) if adult or R.random() < 0.6 else "",
                     "" if adult else pname, "" if adult else rel, "" if adult else pphone,
                     R.choice(KHOA), R.choice(NGUON), "", note])
    wb = Workbook(); ws = wb.active; ws.title = "Data đăng ký"
    write_sheet(ws, LEAD_HEAD, rows, [6, 13, 24, 12, 8, 26, 34, 13, 22, 8, 13, 20, 14, 12, 30])
    date_cells(ws, ["B", "D"])
    guide(wb, LEAD_GUIDE)
    wb.save(OUT / "Data-dang-ky-mau-80-hoc-sinh.xlsx")

    # ---- File có lỗi: 8 dòng đúng + các dòng bẫy (ghi rõ ở cột Ghi chú) ----
    good = [r[:] for r in rows[:8]]
    D = dt.datetime
    traps = [
        [9, D(2026, 12, 3), "  Nguyễn   Văn   An  ", D(2010, 5, 5), "Nam", "THCS Lê Lợi", "", 900100001, "Nguyễn Văn Bố", "Cha", 900100002, "HSK 1", "Facebook", "", "Tên thừa dấu cách + SĐT mất số 0 → app tự sửa"],
        [10, "05/12/2026", "Phan Thị Hồng Nhung", "12/08/2010", "Nữ", "", "", "+84 900 100 003", "Phan Văn Thái", "Cha", "+84900100004", "HSK 1", "Website", "", "SĐT dạng +84 → app tự chuẩn hóa"],
        good[1][:1] + [D(2026, 12, 6)] + good[1][2:14] + ["Đăng ký 2 lần (trùng tên + SĐT dòng 2) → mặc định bỏ qua"],
        [12, D(2026, 12, 6), "Hà Văn Sai Số", D(2011, 3, 3), "Nam", "", "", "12345", "Hà Thị Sai", "Mẹ", "09001", "HSK 1", "Facebook", "", "SĐT thiếu số → cảnh báo"],
        [13, D(2026, 12, 7), "", D(2011, 4, 4), "Nữ", "", "", "0390100013", "Không Tên", "Mẹ", "0900100013", "HSK 1", "Zalo", "", "Thiếu tên học sinh → dòng lỗi"],
        [14, "31/04/2026", "Kiều Anh Thư", "29/02/2011", "Nữ", "", "", "0390100014", "Kiều Văn Tú", "Cha", "0900100014", "HSK 2", "Zalo", "", "Ngày không có thật → cảnh báo"],
        [15, D(2026, 12, 8), "Nguyễn Hoàng Bảo Ngọc Phương Thảo Minh Châu Thiên Kim Anh Thư", D(2011, 6, 6), "Nữ", "", "", "0390100015", "Nguyễn Văn Dài", "Cha", "0900100015", "HSK 1", "Facebook", "", "Tên quá 40 ký tự → dòng lỗi"],
        [16, D(2026, 12, 9), "Bé Na 🌸", D(2015, 7, 7), "Nữ", "", "", "", "Mẹ Na", "Mẹ", "0900100016", "HSK 1", "Facebook", "", "Tên có emoji → dòng lỗi"],
        [17, D(2026, 12, 9), "Tô Văn Kiểm", D(2011, 8, 8), "Nam", "", "", "0390100017", "Tô Thị Thử", "Mẹ", "0900100017", "HSK 1", "Facebook", "", '=HYPERLINK("http://x.test","bam") – công thức chỉ lưu như chữ'],
        [18, D(2026, 12, 10), "Dương Thị Lạ", D(2011, 9, 9), "nu", "", "", "0390100018", "Dương Văn Lạ", "Bố", "0900100018", "ielts hoặc hsk", "TikTok", "Sale Không Có", "Sale chưa có tài khoản → cảnh báo"],
    ]
    wb = Workbook(); ws = wb.active; ws.title = "Data đăng ký"
    write_sheet(ws, LEAD_HEAD, good + traps, [6, 13, 30, 12, 8, 22, 20, 16, 18, 8, 16, 16, 12, 14, 50])
    date_cells(ws, ["B", "D"])
    guide(wb, LEAD_GUIDE + [[], ["File này cố ý có lỗi: xem cột Ghi chú để biết app sẽ báo gì. Tick “Bỏ qua dòng lỗi” để nhập phần đúng."]])
    wb.save(OUT / "Data-dang-ky-co-loi.xlsx")


PAY_HEAD = ["STT", "Mã NV", "Họ tên", "Chức vụ", "Định mức lương", "Ngày công thực tế", "Buổi dạy", "Lương chính", "Lương tăng ca",
            "Lương ngày lễ", "Phụ cấp", "Thưởng", "BHXH", "Thuế TNCN", "Tổng lương", "Ứng lương", "Thực lĩnh"]
STAFF = [
    ("GV-01", "Lý Minh Châu", "Giáo viên tiếng Trung", 9_000_000, 48), ("GV-02", "Trần Quốc Bảo", "Giáo viên tiếng Trung", 8_500_000, 44),
    ("GV-03", "Phạm Thu Hà", "Giáo viên tiếng Anh", 9_500_000, 52), ("GV-04", "Lê Quang Huy", "Giáo viên tiếng Anh", 8_000_000, 40),
    ("GV-05", "Nguyễn Ngọc Ánh", "Trợ giảng", 5_500_000, 36), ("NV-KT01", "Đỗ Thu Trang", "Kế toán", 10_000_000, 0),
    ("NV-LT01", "Hoàng Thị Mai", "Lễ tân – tư vấn", 6_000_000, 0), ("NV-TV01", "Vũ Khánh Linh", "Tư vấn tuyển sinh", 6_500_000, 0),
    ("NV-TV02", "Bùi Thanh Tùng", "Tư vấn tuyển sinh", 6_500_000, 0), ("NV-QL01", "Đặng Văn Hải", "Quản lý cơ sở", 14_000_000, 0),
    ("NV-BV01", "Ngô Văn Lực", "Bảo vệ", 5_000_000, 0), ("NV-TV03", "Mai Phương Thảo", "Tư vấn tuyển sinh", 6_500_000, 0),
]


def pay_row(i, code, name, pos, norm, sessions, days=26, ot=0, holiday=0, allow=0, bonus=0, adv=0):
    base = round(norm * days / 26 / 1000) * 1000
    bh = round(norm * 0.105 / 1000) * 1000
    gross = base + ot + holiday + allow + bonus
    pit = max(0, round((gross - bh - 11_000_000) * 0.05 / 1000) * 1000)
    return [i, code, name, pos, norm, days, sessions or None, base, ot, holiday, allow, bonus, bh, pit, gross, adv, gross - bh - pit - adv]


PAY_GUIDE = [
    ["MẪU NHẬP BẢNG LƯƠNG – WorldMap EDU (dữ liệu ẢO để thử)"],
    [],
    ["Cột", "Quy tắc"],
    ["Họ tên, Lương chính, Thực lĩnh", "BẮT BUỘC (thiếu cột → app báo thiếu cột, không nhập)."],
    ["Mã NV", "Nên có: khớp nhân sự chắc chắn hơn theo tên. Người chưa có hồ sơ → app ghi “Sẽ tạo N nhân sự mới” khi xem trước."],
    ["Ngày công thực tế", "0–31."],
    ["Các cột tiền", "Số nguyên đồng, không âm. Thực lĩnh = Tổng lương − BHXH − Thuế − Ứng lương (app kiểm lệch)."],
    ["Ứng lương", "Khoản ứng phải được chi trước bằng phiếu chi khoản mục “Trả lương”, nếu không app cảnh báo."],
    ["Dòng tiêu đề trên cùng", "Được phép có dòng “Bảng lương tháng MM/YYYY” phía trên; dòng TỔNG CỘNG cuối bảng được bỏ qua."],
    [],
    ["Cách nhập"],
    ["1", "Kế toán → Tiền lương → Nhập bảng lương từ Excel → chọn tháng 12/2026 → chọn file → Xem trước."],
    ["2", "Kiểm danh sách lỗi / nhân sự mới → Nhập → Chốt bảng lương → Trả lương."],
]


def pay_save(path, rows, head=PAY_HEAD, extra_guide=()):
    wb = Workbook(); ws = wb.active; ws.title = "Bảng lương"
    ws.append(["Bảng lương tháng 12/2026"]); ws.cell(1, 1).font = Font(bold=True, size=13)
    ws.append([])
    ws.append(head)
    for c in ws[3]:
        c.font = BOLD; c.fill = HEAD_FILL; c.alignment = Alignment(wrap_text=True)
    for r in rows:
        ws.append(r)
    if rows and len(rows[0]) == len(PAY_HEAD):
        tot = ["", "", "TỔNG CỘNG"] + [""] * 4 + [sum((r[k] or 0) for r in rows) for k in range(7, 17)]
        ws.append(tot); ws.cell(ws.max_row, 3).font = BOLD
    for row in ws.iter_rows(min_row=4):
        for c in row[4:]:
            if isinstance(c.value, int):
                c.number_format = "#,##0"
    for i, w in enumerate([5, 9, 20, 22, 13, 10, 9, 12, 10, 10, 10, 10, 10, 10, 12, 10, 12], 1):
        ws.column_dimensions[ws.cell(3, i).column_letter].width = w
    guide(wb, PAY_GUIDE + list(extra_guide))
    wb.save(path)


def pay_files():
    rows = []
    for i, (code, name, pos, norm, sess) in enumerate(STAFF, 1):
        days = R.choice([26, 26, 25, 24, 26, 22])
        rows.append(pay_row(i, code, name, pos, norm, sess, days, ot=R.choice([0, 0, 300_000]), allow=R.choice([0, 500_000, 700_000]),
                            bonus=R.choice([0, 0, 1_000_000]), adv=0))
    pay_save(OUT / "Bang-luong-12-2026-mau.xlsx", rows)

    bad = [r[:] for r in rows[:4]]
    bad.append(pay_row(5, "GV-01", "Lý  Minh Châu", "Giáo viên", 9_000_000, 0, 2))                      # trùng người (thêm dấu cách)
    bad.append(pay_row(6, "", "Người Lạ Chưa Có Hồ Sơ", "Bảo vệ ca đêm", 5_000_000, 0, 26))           # chưa có hồ sơ → tạo mới
    r = pay_row(7, "NV-LT01", "Hoàng Thị Mai", "Lễ tân", 6_000_000, 0, 40); r[7] = -500_000; bad.append(r)  # ngày công 40, lương âm
    r = pay_row(8, "NV-KT01", "Đỗ Thu Trang", "Kế toán", 10_000_000, 0, 26); r[16] = r[16] + 1_000_000; bad.append(r)  # thực lĩnh lệch
    pay_save(OUT / "Bang-luong-12-2026-co-loi.xlsx", bad, extra_guide=[[], ["File này cố ý có lỗi: dòng 5 trùng người, dòng 6 người chưa có hồ sơ, dòng 7 ngày công 40 + lương âm, dòng 8 thực lĩnh lệch."]])
    pay_save(OUT / "Bang-luong-12-2026-thieu-cot.xlsx", [r[:7] for r in rows[:4]], head=PAY_HEAD[:7],
             extra_guide=[[], ["File này cố ý thiếu cột Lương chính và Thực lĩnh → app báo thiếu cột."]])


lead_files()
pay_files()
print("Đã tạo:", ", ".join(sorted(p.name for p in OUT.glob("*.xlsx"))))
