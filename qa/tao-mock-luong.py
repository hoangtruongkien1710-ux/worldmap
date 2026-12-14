"""Tạo file bảng lương thử cho tester (QA): 1 file đúng, 1 file lỗi (thiếu cột, trùng người, số âm, người lạ)."""
from openpyxl import Workbook
H = ["STT", "Mã NV", "Họ tên", "Chức vụ", "Ngày công", "Lương chính", "Phụ cấp", "Thưởng", "BHXH", "Thuế TNCN", "Tổng lương", "Ứng lương", "Thực lĩnh"]
def row(i, code, name, pos, days, base, pc=0, th=0, bh=0, tax=0, ung=0):
    g = base + pc + th
    return [i, code, name, pos, days, base, pc, th, bh, tax, g, ung, g - bh - tax - ung]
def save(path, rows, header=H):
    wb = Workbook(); ws = wb.active
    ws.append(["Bảng lương tháng 12/2026"]); ws.append([]); ws.append(header)
    for r in rows: ws.append(r)
    ws.append(["", "", "TỔNG CỘNG"]); wb.save(path)
ok = [row(1, "GV-01", "Lý Minh Châu", "Giáo viên", 26, 9_000_000, 500_000, 0, 945_000),
      row(2, "GV-04", "Lê Quang Huy", "Giáo viên", 24, 8_000_000, 0, 1_000_000, 840_000, 0, 2_000_000),
      row(3, "NV-KT01", "Đỗ Thu Trang", "Kế toán", 26, 10_000_000, 700_000, 0, 1_050_000, 150_000),
      row(4, "NV-LT01", "Hoàng Thị Mai", "Lễ tân – tư vấn", 22, 6_000_000)]
save("qa/mock-luong-12-2026-dung.xlsx", ok)
bad = ok[:2] + [row(3, "GV-01", "Lý  Minh Châu", "Giáo viên", 2, 100_000),  # trùng người (thêm dấu cách)
                row(4, "", "Người Lạ Không Có", "Bảo vệ", 26, 5_000_000),
                row(5, "NV-LT01", "Hoàng Thị Mai", "Lễ tân", 40, -500_000)]  # ngày công 40, lương âm
save("qa/mock-luong-12-2026-loi.xlsx", bad)
save("qa/mock-luong-thieu-cot.xlsx", [r[:5] for r in ok], header=H[:5])
print("ok")
