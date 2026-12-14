# Báo cáo tester – 14/12/2026

Cách thử: DB thử riêng `worldmap_qa` + app thử cổng **3007** (không đụng DB `worldmap` đang dùng). Xóa dữ liệu giao dịch của DB thử, giữ danh mục (16 tài khoản, 13 khóa, 8 phòng, 3 quỹ/TK ngân hàng, 7 nhân sự, 6 NCC), rồi làm lại từ đầu như người dùng thật, đăng nhập lần lượt **admin → quản lý → sale → giáo viên → kế toán**.

Dữ liệu mẫu (thư mục `qa/`):
- `tao-mock-data.py` → `mock-data-dang-ky.xlsx` (31 dòng, có dòng bẫy: tên thừa dấu cách, SĐT thiếu 0 / +84 / sai, anh em chung SĐT PH, đăng ký trùng, thiếu tên, ngày 31/04 và 29/02/2011, tên 64 ký tự, tên có emoji, ghi chú `=HYPERLINK` và `<script>`, STT trùng/trống, dòng trống), `mock-data-dang-ky-sai-mau.xlsx` (thiếu cột tên), `mock-data-dang-ky-da-sua.xlsx`.
- `tao-mock-luong.py` → bảng lương đúng, bảng lương lỗi (trùng người, người lạ, lương âm, ngày công 40), bảng thiếu cột.

**Tổng: khoảng 120 tình huống thử, 33 lỗi/vấn đề: đã sửa hết (14 lỗi + 19 việc chờ quyết).**

Mức độ: **Cao** = sai tiền/sổ sách hoặc lộ quyền · **TB** = sai nghiệp vụ, người dùng dễ nhầm · **Thấp** = giao diện, câu chữ.

## Kế toán (tóm tắt riêng)

- **Đã thử:** phiếu thu/chi (0đ, số rất lớn, vượt quỹ, ngày tương lai/2020), sửa và hủy chứng từ (bút toán đảo, số dư về đúng), chuyển tiền quỹ ↔ ngân hàng, hóa đơn mua hàng NCC (hạn trả sai, trả thiếu, trả thừa, bấm đúp), nhập bảng lương từ Excel (file đúng, thiếu cột, trùng người, lương âm, ngày công 40, người lạ) → chốt → trả lương (thiếu quỹ bị chặn), kiểm quỹ (báo thiếu 100k), 6 báo cáo, 4 file Excel, thu học phí ra đúng PT/BC và bút toán, kế toán không vào được Tuyển sinh / Người dùng / Cài đặt, 390px.
- **Sổ sách:** 0 bút toán lệch Nợ/Có; số dư từng quỹ và TK ngân hàng theo chứng từ khớp với sổ cái.
- **Lỗi đã sửa:** STT 1, 2, 9, 10, 11, 14 (cùng 3, 4 ở phần thu học phí).
- **Việc chờ quyết đã xử lý:** STT 15, 16, 17, 18, 24, 33.

## Đã sửa (có test, build lại và thử lại trên app thử)

| STT | Vai trò | Bước tái hiện | Mong đợi | Thực tế (trước khi sửa) | Mức | Trạng thái |
|---|---|---|---|---|---|---|
| 1 | Kế toán | Quỹ tiền mặt còn 50,5 tr → lập Phiếu chi 60 tr | Chặn: quỹ không đủ tiền | Lưu được, **quỹ âm −9,5 tr**; sửa phiếu lên 80 tr cũng lưu được | **Cao** |
| 2 | Kế toán | Chi phí › hóa đơn NCC › Trả 5 tr, **bấm đúp** nút lưu | Trả 1 lần | Ra **2 phiếu chi** (trả 10 tr). Lỗi chung mọi form: bấm đúp gửi 2 lần | **Cao** |
| 3 | QL/Kế toán | Thu học phí, ngày thu 20/01/2027 (tương lai) | Chặn | Lưu được, phiếu thu tháng 01/2027 | TB |
| 4 | Quản lý | Học viên đã đóng 2 tr → bấm “Hủy chờ” (hủy chốt) | Chặn, bảo hủy lần thu / hoàn tiền trước | Hủy được, **2 tr vẫn nằm trong sổ** và doanh thu, không ai thấy | **Cao** |
| 5 | Quản lý | Xếp học viên vào lớp rồi **Xóa lớp** (lớp chưa điểm danh, chưa thu) | Học viên quay lại danh sách chờ | Học viên kẹt “Lớp · …” không có lớp, **mất nút Xếp lớp** | **Cao** |
| 6 | Quản lý | Xếp lớp / Sửa ghi danh với ngày vào học 01/12/2027 (sau ngày kết thúc lớp) | Chặn | Lưu được | TB |
| 7 | Sale | Chốt khóa học phí 0đ hoặc 42.860.000 (gõ thừa số 0, giá 4.286.000) | Cảnh báo, tick “Học phí đúng” mới lưu | Lưu im lặng | TB |
| 8 | Admin | Khóa tài khoản sale **đang đăng nhập** | Bị đẩy ra ngay | Vẫn dùng được đến **12 giờ** (phiên JWT). Đổi vai trò cũng chậm như vậy | **Cao** |
| 9 | Kế toán | Báo cáo › Thu chi ngày có chuyển tiền quỹ → ngân hàng 20 tr | Tổng thu/chi không tính chuyển nội bộ | Tổng thu 22,1 tr, tổng chi 60,2 tr (cộng 20 tr hai lần), lệch với Tổng quan | TB |
| 10 | Kế toán | Hủy phiếu thu / sửa ngày phiếu làm quỹ âm ở ngày sau | Chặn | Không kiểm | TB |
| 11 | Kế toán | Nhập bảng lương có lương âm | Báo “Số âm ở cột Lương chính” | Báo “cột baseSalary” (tên biến tiếng Anh) | Thấp |
| 12 | Mọi vai trò | Trang chủ | Không còn chữ “giai đoạn 4 / Xem lộ trình” | Còn dòng giữ chỗ cũ | Thấp |
| 13 | Sale | Ô chọn khóa khi chốt | “HSK 1” | “HSK 1 · HSK 1” (mã trùng tên) | Thấp |
| 14 | Kế toán | Chuyển tiền vượt số dư quỹ | Chặn | Không kiểm (cùng gốc với lỗi 1) | **Cao** |

Chỗ sửa: `src/lib/accounting/cash-service.ts` (`assertEnoughCash` + test `cash-balance.test.ts`), `src/lib/actions/cash.ts`, `src/components/ui/modal.tsx` (chặn gửi 2 lần), `src/lib/tuition/*.ts`, `src/lib/actions/leads.ts` / `students.ts` / `classes.ts`, `src/lib/leads/fee.ts` (+ test), `src/lib/auth/session.ts` (`currentUser` đọc lại DB mỗi lần), `src/app/ke-toan/bao-cao/page.tsx`, `src/lib/accounting/payroll.ts` (+ test).

**Việc cần anh/chị làm thêm:** dữ liệu cũ có thể còn học viên bị kẹt do lỗi 5. Kiểm tra trên DB thật:
```sql
select count(*) from "WaitlistEntry" where status='PLACED' and "enrollmentId" is null;
-- nếu > 0, trả về danh sách chờ:
update "WaitlistEntry" set status='WAITING', "classId"=null, "placedAt"=null, "placedById"=null where status='PLACED' and "enrollmentId" is null;
```

## Chờ quyết → đã xử lý theo đề xuất (14/12/2026)

| STT | Vai trò | Bước tái hiện | Mong đợi | Thực tế | Mức | Trạng thái |
|---|---|---|---|---|---|---|
| 15 | Kế toán | Tổng hợp (bảng cân đối số phát sinh) | TK 1111 = sổ quỹ (20,5 tr) | Sổ cái báo 1111 **Có 29,5 tr**, vì **số dư đầu kỳ** của quỹ/ngân hàng (khai ở Danh mục) không có bút toán. Cần bút toán số dư đầu (Nợ 111/112 – Có 411)? | **Cao** | ✅ Đã sửa (4583a82): bút toán SDĐK Nợ 1111/1121 – Có 411, sửa ở Danh mục; thử lại: sổ quỹ = sổ cái cả 3 quỹ |
| 16 | Kế toán | Bảng lương có “Ứng lương” 2 tr → chốt → trả lương | 334 về 0 | 334 còn Có 2 tr (ứng lương không bù trừ 141/111). Báo cáo Công nợ lại ghi “lương còn phải trả 0đ” → 2 chỗ lệch nhau | TB | ✅ Đã sửa (4583a82): bảng lương cảnh báo khi ứng lương chưa có phiếu chi “Trả lương” tương ứng |
| 17 | QL | Thu học phí ngày 01/01/2020 | Chặn ngày quá cũ / trước ngày chốt / kỳ đã khóa sổ | Lưu được, rơi vào năm 2020 (sổ cái 131 đầu kỳ âm). Có cần khóa sổ theo tháng? | TB | ✅ Đã sửa (4583a82): khóa sổ theo tháng (admin, Danh mục), chặn lập/sửa/hủy chứng từ và thu học phí trong tháng khóa; thử lại: bị chặn |
| 18 | QL | Thu 1 phần cho khóa chưa xếp lớp | Doanh thu ghi khi khai giảng (theo chú thích) | Doanh thu 5113 ghi **ngay khi thu lần đầu** đủ cả học phí chốt (8,6 tr), dù chưa có lớp | TB | ✅ Đã sửa (4583a82): thu trước khi có lớp ghi Có 3387, xếp lớp mới chuyển sang 5113; dữ liệu cũ giữ nguyên; thử lại đúng |
| 19 | Quản lý/Admin | Lớp chạy qua Tết | Có ngày nghỉ lễ, tự lùi buổi | Không có danh mục ngày nghỉ; phải “Cho nghỉ buổi” từng buổi | TB | ✅ Đã sửa (72b58e4): lịch nghỉ lễ/Tết ở Cài đặt (mặc định 2027, mùng 1 Tết = 06/02/2027); buổi rơi vào ngày nghỉ tự nghỉ, lớp lùi ngày kết thúc; thử lại đúng |
| 20 | Quản lý | Cho học viên vào lớp đã học 12/30 buổi | Học phí theo buổi còn lại? | Vẫn tính trọn khóa; tự sửa tay | TB | ✅ Đã sửa (695dda0): khi xếp lớp tick “tính theo buổi còn lại” → học phí × buổi còn lại / tổng buổi, tròn nghìn; hoặc sửa tay; bút toán giảm Nợ 3387/5113 – Có 131. Thử lại: 4.286.000 → 2.572.000 (18/30 buổi) |
| 21 | Admin | Nhập Excel: 2 anh em chung SĐT phụ huynh | Nhập cả 2 | Dòng thứ 2 bị coi trùng và **bỏ qua mặc định**. Đề xuất: trùng = cùng SĐT **và** cùng tên | TB | ✅ Đã sửa (72b58e4): trùng = cùng tên + cùng SĐT; anh em chung SĐT vẫn nhập, ghi chú “Chung SĐT với …” |
| 22 | Admin | File có 1 dòng lỗi | Nhập các dòng đúng, bỏ dòng lỗi | Cả file bị chặn | Thấp | ✅ Đã sửa (72b58e4): tick “Bỏ qua dòng lỗi” để nhập các dòng đúng |
| 23 | Sale | Thêm học viên chờ lớp có SĐT của khách sale khác, tick “Vẫn thêm” | Chặn / cần quản lý duyệt | Sale tự lấy được khách của người khác | TB | ✅ Đã sửa (72b58e4): sale không tạo được hồ sơ mới cho khách (cùng tên + SĐT) của sale khác; quản lý dùng “Giao lại” (có nhật ký) |
| 24 | Kế toán | Nhập bảng lương có người chưa có hồ sơ | Hỏi trước | Tự tạo nhân sự mới “NV-01” | Thấp | ✅ Đã sửa (1691b95): vẫn tự tạo nhân sự (theo quyết định), bản xem trước ghi rõ “Sẽ tạo N nhân sự mới: mã + tên”, lưu nhật ký |
| 25 | Giáo viên | Giáo viên ốm, muốn báo nghỉ buổi | Tự “Cho nghỉ buổi” hoặc gửi yêu cầu | Menu ⋮ của giáo viên chỉ có “Điểm danh”; phải nhờ quản lý | Thấp | ✅ Đã sửa (685aeb4): giáo viên tự “Báo nghỉ” buổi chưa diễn ra của lớp mình (server kiểm quyền), lớp tự lùi ngày kết thúc, nhật ký teacher-cancel; trang chủ quản lý hiện danh sách |
| 26 | Sale | Ghi trao đổi, “ngày làm tiếp” ở quá khứ | Cảnh báo | Lưu im lặng | Thấp | ✅ Đã sửa (72b58e4): ngày hẹn không chọn được / không lưu được ngày quá khứ |
| 27 | Admin | Nhập lại cùng file | Không nhân đôi | Dòng **không có SĐT hợp lệ** bị nhập lần 2 | Thấp | ✅ Đã sửa (72b58e4): không có SĐT thì so tên + ngày sinh; nhập lại cùng file không nhân đôi |
| 28 | Admin | Nhập tên có emoji “Bé Na 🌸” | Theo chuẩn tên | Nhận | Thấp | ✅ Đã sửa (72b58e4): họ tên chỉ nhận chữ cái, dấu cách và . - ' |
| 29 | Admin | Chia data | “Tổng 28/28 hồ sơ” | “Tổng 0/30” (đếm theo STT, file có STT trống) | Thấp | ✅ Đã sửa (72b58e4): đếm theo hồ sơ thật (“Đã chọn x/28 hồ sơ”) |
| 30 | Admin | Trang “Đợt nhập & chia data” | Có nút nhập / chỉ chỗ nhập | Không có, phải về Data đăng ký | Thấp | ✅ Đã sửa (72b58e4): thêm nút “Nhập Excel” ở trang Đợt nhập |
| 31 | Mọi vai trò | Ô số vượt min/max | Thông báo tiếng Việt | Thông báo tiếng Anh của trình duyệt (tùy ngôn ngữ máy) | Thấp | ✅ Đã sửa (72b58e4): thông báo kiểm tra ô bằng tiếng Việt |
| 32 | QL/Kế toán | Ô tiền gõ “-100000” | Báo lỗi số âm | Tự bỏ dấu “-” thành 100.000 (dễ nhầm) | Thấp | ✅ Đã sửa (00ce9b6): giữ dấu trừ, báo “… không được âm” và chặn lưu |
| 33 | QL | Thu học phí: tài khoản nhận mặc định | “Vietcombank – TK thu học phí” | Mặc định “Techcombank – TK chi” (xếp theo chữ cái) | Thấp | ✅ Đã sửa (72b58e4): TK có “thu học phí” trong tên được chọn mặc định |

## Đã thử và chạy đúng (không lỗi)

- **Admin – tạo lớp:** không chọn buổi; giờ kết thúc trước giờ bắt đầu; ca qua nửa đêm; sĩ số 0; 301 buổi; trùng phòng; trùng giáo viên (cả khi sửa lớp); ngày kết thúc tự tính lại.
- **Nhập data:** sai mẫu; thiếu tên / tên quá dài thì chặn; cảnh báo SĐT/ngày sai; 29/02/2011 bị bắt; trùng thì bỏ qua; dải chia data chồng nhau / vượt STT.
- **Sale:** URL cấm (lớp, học viên, kế toán, người dùng, cài đặt, lịch sử đợt) đều chuyển hướng; xuất data 403; hồ sơ sale khác chỉ xem (máy chủ cũng chặn); XSS bị escape; 2 dấu cách bị chặn; chốt trùng khóa bị chặn.
- **Thu tiền:** 0đ, vượt số còn nợ đều chặn; bấm 3 lần chỉ thu 1 lần; tiền mặt/chuyển khoản sinh đúng PT/BC và bút toán.
- **Xếp lớp:** vượt sĩ số; khóa không khớp; trùng giờ có cảnh báo + tick xác nhận.
- **Giáo viên:** chỉ thấy lớp mình (lớp khác 404); không có Kế toán/Tuyển sinh; điểm danh chỉ học viên đã vào lớp trước ngày đó; ngày tương lai không điểm danh được.
- **Giữa khóa:** cho nghỉ 1 buổi thì ngày kết thúc tự lùi; học bù trùng giáo viên bị chặn; đổi lịch CN → T6 thì giữ buổi cũ đã học; xóa lớp đã có điểm danh bị chặn.
- **Kế toán:** hóa đơn NCC (hạn trả trước ngày HĐ bị chặn, trả vượt bị chặn); nhập lương (thiếu cột, trùng người, số âm, ngày công > 31 đều bị bắt); chốt → trả lương; hủy chứng từ có bút toán đảo; kiểm quỹ báo thiếu 100k; 6 báo cáo mở được; 4 file Excel tải được.
- **Sổ sách:** mọi bút toán Nợ = Có (0 bút toán lệch); số dư từng quỹ/TK ngân hàng theo chứng từ = theo sổ cái (ngoài số dư đầu kỳ, xem mục 15).
- **390px:** 9 trang chính (trang chủ, đã chốt, sĩ số, điểm danh, tổng quan kế toán, sổ quỹ, báo cáo, lương, chi phí) không tràn ngang.
- **Khóa tài khoản đang đăng nhập** (sau khi sửa): bị đẩy về trang đăng nhập ngay, xuất file 403, không lặp chuyển trang.

## Chưa thử

- Hai người cùng sửa một bản ghi cùng lúc (chỉ thử được bấm đúp trong 1 trình duyệt).
- Đối chiếu sao kê ngân hàng; ngân sách tháng (chỉ xem số trên báo cáo Chi phí); phân trang khi có trên 50 dòng (DB thử ít dữ liệu).
- Rollover năm: chưa có dữ liệu thật qua 31/12 (mới thử ngày 2020 và 2027 ở mục 3, 17).
