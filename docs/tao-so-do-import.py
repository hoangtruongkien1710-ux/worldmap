"""Sinh sơ đồ luồng dữ liệu từ lúc import Excel (SVG) cho hướng dẫn sử dụng.

Chạy: python docs/tao-so-do-import.py  →  docs/so-do-tu-import.svg
Nội dung bám theo prisma/schema.prisma và src/lib/actions/*.ts (tên bảng/trường thật).
"""
from html import escape
from pathlib import Path

W, H = 1830, 1150
BW, BH = 290, 205
COLS = [30 + i * 370 for i in range(5)]
ROWS = [78, 398, 718]

# (tiêu đề, ai · màn hình, các dòng dữ liệu, kiểu)  kiểu: n=thường, m=tiền, d=dữ liệu chưa ghi
NODES = [
    ("1. File Excel data đăng ký", "Quản trị, Quản lý · Data đăng ký › Nhập Excel",
     ["Chọn file .xlsx + ghi “Nguồn data”", "Cột: họ tên, SĐT HS/PH, ngày sinh,", "khóa quan tâm, sale, STT, ghi chú…", "Bấm “Xem trước”"], "n"),
    ("2. Xem trước – kiểm từng dòng", "Phần mềm · CHƯA ghi gì vào dữ liệu",
     ["Thiếu cột / sai mẫu → báo, dừng", "Tên sai (quá 40 ký tự, số, emoji) → dòng lỗi", "Trùng = cùng tên + cùng SĐT", "(không SĐT: tên + ngày sinh) → mặc định bỏ", "Chung SĐT, khác tên → nhập + ghi chú", "Tick “Bỏ qua dòng lỗi” → nhập phần đúng"], "d"),
    ("3. Đợt nhập", "Phần mềm · bấm “Nhập data”",
     ["Tạo LeadImportBatch:", "source, fileName, importedById,", "importedAt, rowCount, skippedDup, note", "AuditLog: import"], "n"),
    ("4. Hồ sơ khách", "Phần mềm · Data đăng ký",
     ["Tạo Lead (mỗi dòng 1 hồ sơ):", "code HSxxxx, seq (STT), batchId,", "studentName, studentPhone, parentPhone,", "birthDate, interestText, source,", "note (+ “Chung SĐT với …”), status = NEW"], "n"),
    ("5. Chia data cho sale", "Quản trị, Quản lý · Đợt nhập › Chia data",
     ["Dải “Từ STT – Đến STT – Sale”", "Cập nhật Lead.assignedToId, assignedAt", "Không ghi đè dòng đã giao (trừ khi tick)", "AuditLog: assign-ranges"], "n"),

    ("6. Chăm sóc, tư vấn", "Sale · hồ sơ › Ghi trao đổi",
     ["Tạo LeadContact: channel, content,", "result, userId, at", "Lead.status: NEW → CONSULTED…,", "nextAction, nextActionDate (không quá khứ)"], "n"),
    ("7. Chốt khóa (Đã đăng ký)", "Sale · hồ sơ › Chốt thêm khóa",
     ["Tạo WaitlistEntry: courseId, fee,", "saleId, status = WAITING", "Lead.status = REGISTERED", "Học phí 0đ / lệch lớn → phải tick xác nhận", "Sale tự thêm: chặn lấy khách sale khác"], "n"),
    ("8. Thu tiền (chưa cần lớp)", "Quản lý, Kế toán · Học viên đã chốt › Thu",
     ["Tạo Student (lần đầu), Invoice (month,", "lockedDetail), Payment (amount, method,", "paidAt, entryId), CashTxn PT/BC", "Bút toán HP: Nợ 131 / Có 3387 (chưa lớp)", "hoặc Có 5113 (đã có lớp)", "PT/BC: Nợ 1111|1121 / Có 131"], "m"),
    ("9. Xếp lớp", "Quản lý · Bảng sĩ số / Đã chốt › Xếp lớp",
     ["Tạo Enrollment (classId, joinDate)", "WaitlistEntry: PLACED, classId, enrollmentId", "Payment.classId gắn vào lớp", "HP: Nợ 3387 / Có 5113 (doanh thu)", "Giữa khóa: fee × buổi còn lại / tổng buổi", "→ Nợ 3387|5113 / Có 131; trùng giờ: cảnh báo"], "n"),
    ("10. Học viên của lớp", "Quản lý · Lớp học › Học viên",
     ["Enrollment.status ACTIVE / nghỉ lớp", "(leaveDate), ưu đãi monthlyDiscount,", "percentDiscount", "Học phí tháng: Invoice (month) khóa", "số phải thu → thu như bước 8"], "n"),

    ("11. Buổi học, nghỉ, học bù", "Quản lý, Giáo viên · Lịch học / Lớp › Điểm danh",
     ["Session tự sinh theo lịch (SCHEDULE)", "Cho nghỉ / GV báo nghỉ: status CANCELLED,", "cancelReason → Class.endDate tự lùi", "Học bù: Session MAKEUP (kiểm trùng)", "Nghỉ lễ: Setting calendar.holidays"], "n"),
    ("12. Điểm danh", "Giáo viên · Lớp › Điểm danh",
     ["Attendance: sessionId, studentId,", "status PRESENT / EXCUSED / ABSENT, note", "Session.taughtContent, homework", "Chỉ buổi đã đến ngày, lớp của mình"], "n"),
    ("13. Sổ quỹ / Ngân hàng", "Kế toán · Quỹ tiền mặt / Ngân hàng",
     ["CashTxn theo CashAccount (TM, VCB…)", "Phiếu thu/chi, chuyển tiền, trả NCC, lương", "Số dư đầu kỳ: bút toán SDĐK", "Nợ 1111|1121 / Có 411", "Chặn chi vượt số dư"], "m"),
    ("14. Sổ kép", "Phần mềm · Kế toán › Tổng hợp",
     ["JournalEntry (date, voucherType HP/PT/", "BC/PC/BN/LUONG/SDĐK, voucherNo,", "sourceType, sourceId)", "JournalLine (accountCode, debit, credit,", "studentId, classId…) – luôn Nợ = Có"], "n"),
    ("15. Báo cáo", "Kế toán, Quản trị · Kế toán › Báo cáo",
     ["Cân đối số phát sinh, kết quả kinh doanh", "Công nợ học viên (131), NCC (331)", "Thu chi theo ngày (không tính chuyển nội bộ)", "Tải Excel theo bộ lọc"], "n"),
]

# (từ, đến, nhãn, kiểu) kiểu: n=thường, m=tiền
EDGES = [
    (0, 1, "file .xlsx", "n"), (1, 2, "dòng đúng", "n"), (2, 3, "batchId", "n"), (3, 4, "Lead.seq", "n"),
    (4, 5, "assignedToId", "n"), (5, 6, "leadId", "n"), (6, 7, "entryId", "m"), (7, 8, "entryId", "n"), (8, 9, "studentId", "n"),
    (9, 10, "classId", "n"), (10, 11, "sessionId", "n"),
    (7, 12, "CashTxn PT/BC", "m"), (7, 13, "JournalEntry HP", "m"), (12, 13, "PT/BC/PC", "m"), (13, 14, "JournalLine", "n"), (8, 13, "HP 3387→5113", "m"),
]

BRANCHES = [
    ("Hủy chờ (hủy chốt)", "Quản lý · Đã chốt › Hủy chờ", ["Chặn nếu đã thu tiền", "WaitlistEntry CANCELLED + cancelReason", "Lead.status = POSTPONED"]),
    ("Hủy phiếu thu / chứng từ", "Kế toán · Sửa / Hủy chứng từ", ["CashTxn.voidedAt (Payment.voidedAt)", "Bút toán đảo, không xóa dấu vết", "Chặn nếu làm quỹ âm"]),
    ("Xóa lớp", "Quản trị, Quản lý · Cài đặt › Xóa lớp", ["Chặn nếu đã điểm danh", "WaitlistEntry về WAITING", "(học viên quay lại danh sách chờ)"]),
    ("Đổi sale", "Quản trị, Quản lý · hồ sơ › Đổi sale", ["Lead.assignedToId mới, assignedAt", "AuditLog: reassign (từ – đến)", "Sale không tự lấy khách người khác"]),
    ("Khóa sổ tháng", "Quản trị · Kế toán › Danh mục", ["Setting books.lockedMonths", "Chặn lập/sửa/hủy chứng từ, thu tiền", "có ngày trong tháng khóa · AuditLog"]),
]

INK, SOFT, PINK, LINE = "#0b2533", "#4a6470", "#d6246e", "#1f4e79"
FONT = "'Times New Roman', Times, serif"


def pos(i):
    return COLS[i % 5], ROWS[i // 5]


def box(i, n):
    title, who, lines, kind = n
    x, y = pos(i)
    stroke = PINK if kind == "m" else (SOFT if kind == "d" else LINE)
    fill = "#fff5f9" if kind == "m" else ("#f6f8fa" if kind == "d" else "#ffffff")
    dash = ' stroke-dasharray="6 4"' if kind == "d" else ""
    out = [f'<rect x="{x}" y="{y}" width="{BW}" height="{BH}" rx="10" fill="{fill}" stroke="{stroke}" stroke-width="2"{dash}/>',
           f'<rect x="{x}" y="{y}" width="{BW}" height="34" rx="10" fill="{stroke}"/>',
           f'<rect x="{x}" y="{y + 24}" width="{BW}" height="10" fill="{stroke}"/>',
           f'<text x="{x + 12}" y="{y + 23}" font-size="17" font-weight="bold" fill="#fff">{escape(title)}</text>',
           f'<text x="{x + 12}" y="{y + 53}" font-size="13" font-style="italic" fill="{SOFT}">{escape(who)}</text>']
    for k, l in enumerate(lines):
        out.append(f'<text x="{x + 12}" y="{y + 75 + k * 19}" font-size="14" fill="{INK}">{escape(l)}</text>')
    return "\n".join(out)


def anchor(i, side):
    x, y = pos(i)
    return {"r": (x + BW, y + BH / 2), "l": (x, y + BH / 2), "b": (x + BW / 2, y + BH), "t": (x + BW / 2, y)}[side]


def edge(a, b, label, kind):
    color = PINK if kind == "m" else INK
    mk = "mp" if kind == "m" else "mi"
    ra, rb = a // 5, b // 5
    ca, cb = a % 5, b % 5
    if ra == rb and cb == ca + 1:
        (x1, y1), (x2, y2) = anchor(a, "r"), anchor(b, "l")
        path, lx, ly = f"M{x1} {y1}H{x2 - 2}", (x1 + x2) / 2, y1 - 6
        return f'<path d="{path}" stroke="{color}" stroke-width="2" fill="none" marker-end="url(#{mk})"/>' + \
            f'<text x="{lx}" y="{ly}" font-size="11.5" text-anchor="middle" fill="{color}">{escape(label)}</text>'
    if cb == ca and rb == ra + 1:
        (x1, y1), (x2, y2) = anchor(a, "b"), anchor(b, "t")
        return f'<path d="M{x1} {y1}V{y2 - 2}" stroke="{color}" stroke-width="2" fill="none" marker-end="url(#{mk})"/>' + \
            f'<text x="{x1 - 8 if (a, b) == (8, 13) else x1 + 8}" y="{(y1 + y2) / 2 - 18}" font-size="12.5" text-anchor="{'end' if (a, b) == (8, 13) else 'start'}" fill="{color}">{escape(label)}</text>'
    # nối từ cuối hàng xuống đầu hàng sau, hoặc chéo: đi theo hành lang giữa hai hàng
    (x1, y1), (x2, y2) = anchor(a, "b"), anchor(b, "t")
    off = {(4, 5): 0, (9, 10): 0, (7, 12): -14, (7, 13): 14, (8, 13): 28}.get((a, b), 0)
    mid = (y1 + y2) / 2 + off
    path = f"M{x1 + off} {y1}V{mid}H{x2 + off}V{y2 - 2}"
    lx = {(9, 10): x1 - 110, (7, 13): (x1 + x2) / 2 + 40}.get((a, b), (x1 + x2) / 2)
    if (a, b) == (7, 13):
        mid += 16
        path = f"M{x1 + off} {y1}V{mid}H{x2 + off}V{y2 - 2}"
    return f'<path d="{path}" stroke="{color}" stroke-width="2" fill="none" marker-end="url(#{mk})"/>' + \
        f'<rect x="{lx - 78}" y="{mid - 15}" width="156" height="18" fill="#fff" opacity=".9"/>' + \
        f'<text x="{lx}" y="{mid - 2}" font-size="12.5" text-anchor="middle" fill="{color}">{escape(label)}</text>'


def branch(k, b):
    title, who, lines = b
    x, y, w, h = 30 + k * 370, 980, 290, 140
    out = [f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="8" fill="#fff8ec" stroke="#b45309" stroke-width="1.6" stroke-dasharray="5 3"/>',
           f'<text x="{x + 12}" y="{y + 22}" font-size="16" font-weight="bold" fill="#92400e">{escape(title)}</text>',
           f'<text x="{x + 12}" y="{y + 41}" font-size="12.5" font-style="italic" fill="{SOFT}">{escape(who)}</text>']
    for i, l in enumerate(lines):
        out.append(f'<text x="{x + 12}" y="{y + 64 + i * 19}" font-size="14" fill="{INK}">{escape(l)}</text>')
    return "\n".join(out)


def svg():
    parts = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" font-family="{FONT}" role="img" aria-label="Sơ đồ luồng dữ liệu từ lúc nhập Excel đến báo cáo">',
             '<defs><marker id="mi" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="#0b2533"/></marker>'
             '<marker id="mp" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="#d6246e"/></marker></defs>',
             f'<rect width="{W}" height="{H}" fill="#fff"/>',
             f'<text x="30" y="34" font-size="26" font-weight="bold" fill="{LINE}">Luồng dữ liệu WorldMap EDU – từ lúc nhập file Excel data đăng ký đến báo cáo kế toán</text>',
             f'<text x="30" y="58" font-size="14" fill="{SOFT}">Mỗi ô: tên bước · người thao tác và màn hình (chữ nghiêng) · bảng/trường dữ liệu được tạo hoặc cập nhật. Viền hồng / mũi tên hồng: dòng tiền. Viền nét đứt: chưa ghi dữ liệu.</text>']
    for e in EDGES:
        parts.append(edge(*e))
    for i, n in enumerate(NODES):
        parts.append(box(i, n))
    parts.append(f'<text x="30" y="966" font-size="17" font-weight="bold" fill="#92400e">Nhánh đặc biệt (có thể xảy ra ở bất kỳ lúc nào)</text>')
    for k, b in enumerate(BRANCHES):
        parts.append(branch(k, b))
    parts.append("</svg>")
    return "\n".join(parts)


if __name__ == "__main__":
    out = Path(__file__).with_name("so-do-tu-import.svg")
    out.write_text(svg(), encoding="utf-8")
    print(out.name)
