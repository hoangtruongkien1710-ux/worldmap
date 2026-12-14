"""Tạo file Excel data đăng ký mẫu cho tester, có cả dòng chuẩn và dòng bẫy."""
import datetime as dt
import sys
from openpyxl import Workbook

out = sys.argv[1]
H = ["STT", "Ngày đăng ký", "Họ tên học sinh", "Ngày sinh", "Giới tính", "Trường đang học", "Địa chỉ",
     "SĐT học sinh", "Họ tên phụ huynh", "Quan hệ", "SĐT phụ huynh", "Khóa học quan tâm", "Nguồn đăng ký", "Ghi chú"]
D = dt.datetime
normal = [
    ("Nguyễn Minh Anh", "Nam", "THCS Ngô Sĩ Liên", "0912000001", "Nguyễn Văn Hải", "Cha", "0987000001", "HSK 1", "Facebook"),
    ("Trần Thị Bảo Ngọc", "Nữ", "THPT Chuyên Bắc Giang", "0912000002", "Trần Văn Long", "Cha", "0987000002", "IELTS Foundation", "Website"),
    ("Lê Hoàng Phúc", "Nam", "THCS Lê Lợi", "", "Lê Thị Mai", "Mẹ", "0987000003", "HSK 2", "Zalo"),
    ("Phạm Gia Hân", "Nữ", "THPT Ngô Sĩ Liên", "0912000004", "Phạm Văn Đức", "Cha", "0987000004", "HSK 1", "Giới thiệu"),
    ("Đỗ Đức Thắng", "Nam", "Đại học Nông Lâm", "0912000005", "", "", "", "IELTS Mindset 1", "Điện thoại"),
    ("Vũ Khánh Linh", "Nữ", "THCS Trần Phú", "0912000006", "Vũ Văn Toàn", "Cha", "0987000006", "HSK 1", "Facebook"),
    ("Bùi Thanh Tùng", "Nam", "THPT Giáp Hải", "0912000007", "Bùi Thị Hoa", "Mẹ", "0987000007", "HSK 1", "Trực tiếp"),
    ("Hoàng Thu Trang", "Nữ", "THCS Lê Lợi", "0912000008", "Hoàng Văn Nam", "Cha", "0987000008", "HSK 2", "Website"),
    ("Ngô Quang Huy", "Nam", "THPT Chuyên Bắc Giang", "0912000009", "Ngô Thị Lan", "Mẹ", "0987000009", "IELTS Foundation", "Facebook"),
    ("Đặng Mỹ Duyên", "Nữ", "THCS Ngô Sĩ Liên", "0912000010", "Đặng Văn Bình", "Cha", "0987000010", "HSK 1", "Zalo"),
    ("Trịnh Bảo Châu", "Nữ", "THPT Giáp Hải", "0912000011", "Trịnh Văn Hùng", "Cha", "0987000011", "HSK 1", "Facebook"),
    ("Mai Tuấn Kiệt", "Nam", "THCS Trần Phú", "0912000012", "Mai Thị Hương", "Mẹ", "0987000012", "HSK 1", "Website"),
    ("Lý Thảo My", "Nữ", "THPT Ngô Sĩ Liên", "0912000013", "Lý Văn Sơn", "Cha", "0987000013", "IELTS Mindset 1", "Giới thiệu"),
    ("Cao Minh Khôi", "Nam", "THCS Lê Lợi", "0912000014", "Cao Thị Yến", "Mẹ", "0987000014", "HSK 2", "Facebook"),
    ("Tạ Ngọc Ánh", "Nữ", "THPT Chuyên Bắc Giang", "0912000015", "Tạ Văn Quân", "Cha", "0987000015", "HSK 1", "Zalo"),
]
rows = []
for i, (name, g, school, sp, pn, rel, pp, course, src) in enumerate(normal, 1):
    rows.append([i, D(2026, 12, 1) + dt.timedelta(days=i % 10), name, D(2011, (i % 12) + 1, (i % 27) + 1), g, school,
                 f"Số {i} đường Hùng Vương, Bắc Giang", sp, pn, rel, pp, course, src, ""])

# ---- Dòng bẫy (trường hợp thật hay gặp) ----
traps = [
    # tên có khoảng trắng thừa + SĐT mất số 0 đầu (Excel lưu dạng số)
    [16, D(2026, 12, 3), "  Nguyễn   Văn   An  ", D(2010, 5, 5), "Nam", "THCS Lê Lợi", "Bắc Giang", 912000016, "Nguyễn Văn Bố", "Cha", 987000016, "HSK 1", "Facebook", "SĐT mất số 0"],
    # SĐT +84, ngày đăng ký dạng chữ dd/mm/yyyy
    [17, "05/12/2026", "Phan Thị Hồng Nhung", "12/08/2010", "Nữ", "THPT Giáp Hải", "", "+84912000017", "Phan Văn Thái", "Cha", "+84 987 000 017", "HSK 1", "Website", "SĐT dạng +84"],
    # anh chị em ruột: cùng SĐT phụ huynh với dòng 1
    [18, D(2026, 12, 4), "Nguyễn Minh Châu", D(2013, 1, 1), "Nữ", "Tiểu học Lê Lợi", "", "", "Nguyễn Văn Hải", "Cha", "0987000001", "HSK 1", "Giới thiệu", "Em gái của dòng 1"],
    # trùng hẳn dòng 2 (đăng ký 2 lần qua 2 kênh)
    [19, D(2026, 12, 6), "Trần Thị Bảo Ngọc", D(2011, 2, 2), "Nữ", "THPT Chuyên Bắc Giang", "", "0912000002", "Trần Văn Long", "Cha", "0987000002", "IELTS Foundation", "Facebook", "Đăng ký trùng"],
    # SĐT sai
    [20, D(2026, 12, 6), "Hà Văn Sai Số", D(2011, 3, 3), "Nam", "", "", "12345", "Hà Thị Sai", "Mẹ", "09870000", "HSK 1", "Facebook", "SĐT thiếu số"],
    # thiếu tên học sinh
    [21, D(2026, 12, 7), "", D(2011, 4, 4), "Nữ", "", "", "0912000021", "Không Tên", "Mẹ", "0987000021", "HSK 1", "Facebook", "Thiếu tên HS"],
    # ngày sinh không tồn tại (29/02 năm không nhuận) và ngày đăng ký sai
    [22, "31/04/2026", "Kiều Anh Thư", "29/02/2011", "Nữ", "", "", "0912000022", "Kiều Văn Tú", "Cha", "0987000022", "HSK 2", "Zalo", "Ngày sai"],
    # ngày sinh 29/02 năm nhuận (hợp lệ)
    [23, D(2026, 12, 8), "Lưu Gia Bảo", "29/02/2012", "Nam", "", "", "0912000023", "Lưu Thị Mến", "Mẹ", "0987000023", "HSK 1", "Website", "Sinh 29/02 năm nhuận"],
    # tên quá dài (60 ký tự)
    [24, D(2026, 12, 8), "Nguyễn Hoàng Bảo Ngọc Phương Thảo Minh Châu Thiên Kim Anh Thư Ly", D(2011, 6, 6), "Nữ", "", "", "0912000024", "Nguyễn Văn Dài", "Cha", "0987000024", "HSK 1", "Facebook", "Tên quá dài"],
    # emoji + ký tự lạ trong tên
    [25, D(2026, 12, 9), "Bé Na 🌸", D(2015, 7, 7), "Nữ", "", "", "", "Mẹ Na", "Mẹ", "0987000025", "HSK 1", "Facebook", "Tên có emoji"],
    # ghi chú bẫy công thức Excel và mã HTML
    [26, D(2026, 12, 9), "Tô Văn Kiểm Thử", D(2011, 8, 8), "Nam", "", "", "0912000026", "Tô Thị Thử", "Mẹ", "0987000026", "HSK 1", "Facebook", "=HYPERLINK(\"http://x.test\",\"bam\") <script>alert(1)</script>"],
    # khóa quan tâm viết lạ, nguồn lạ, giới tính lạ
    [27, D(2026, 12, 10), "Dương Thị Lạ", D(2011, 9, 9), "nu", "", "", "0912000027", "Dương Văn Lạ", "Bố", "0987000027", "ielts mindset 2 hoặc hsk", "TikTok", "Dữ liệu tự do"],
    # STT trùng với dòng 27
    [27, D(2026, 12, 10), "Âu Minh Trùng STT", D(2011, 10, 10), "Nam", "", "", "0912000028", "Âu Văn Trùng", "Cha", "0987000028", "HSK 1", "Website", "STT trùng"],
    # STT trống
    [None, D(2026, 12, 11), "Không Có STT", D(2011, 11, 11), "Nam", "", "", "0912000029", "Ông Không", "Cha", "0987000029", "HSK 1", "Website", "STT trống"],
    # dòng trống hoàn toàn giữa file
    [None, None, None, None, None, None, None, None, None, None, None, None, None, None],
    # chỉ có SĐT, không gì khác
    [30, None, "Chỉ Có Tên", None, None, None, None, None, None, None, "0987000030", None, None, None],
]
wb = Workbook()
ws = wb.active
ws.title = "Data"
ws.append(H)
for r in rows + traps:
    ws.append(r)
for c in ("B", "D"):
    for cell in ws[c][1:]:
        if isinstance(cell.value, dt.datetime):
            cell.number_format = "dd/mm/yyyy"
wb.save(out)

# File sai mẫu: thiếu cột họ tên
wb2 = Workbook()
w2 = wb2.active
w2.append(["STT", "Ngày", "Số điện thoại", "Ghi chú"])
w2.append([1, "01/12/2026", "0912000099", "thiếu cột họ tên"])
wb2.save(out.replace(".xlsx", "-sai-mau.xlsx"))
print("ok", len(rows) + len(traps), "dòng")
