# Kết quả rà soát toàn app theo kinhnghiemappmau.md (12/12/2026)

Danh sách kiểm: mục 13–14 của `kinhnghiemappmau.md`. Cách rà: quét toàn bộ `src/lib/actions`, các route xuất file/tải tài liệu, mọi ô `<input>/<textarea>` trong `src`, các trang danh sách; thử lại trên localhost:3005.

## Đã đạt sẵn (không cần sửa)
- Mọi server action đều kiểm quyền ở máy chủ (`requirePermission`); `collectFromSheet` gọi lại `collectPayment` có kiểm quyền. Mọi route xuất Excel và tải tài liệu đều kiểm quyền.
- Giáo viên chỉ điểm danh/sửa điểm danh lớp mình (máy chủ chặn); trang lớp của giáo viên khác trả 404. Sale chỉ sửa hồ sơ được giao cho mình.
- Link tài liệu chỉ nhận http/https; đường dẫn file tải về chặn thoát thư mục.
- Xóa lớp, học viên, khoản mục, nhà cung cấp, hóa đơn, bảng lương: đều chặn khi đã có dữ liệu liên quan và có hộp xác nhận; khóa học đã dùng thì chỉ ẩn.
- Ô số nguyên chặn âm và số quá 2 tỷ; ngày công 0–31.
- Xuất Excel ghi chữ dạng chuỗi (không chạy công thức, giữ số 0 đầu SĐT).
- Nút Lưu khóa khi đang lưu (chống bấm 2 lần).
- Không dùng `dangerouslySetInnerHTML` (React tự chống XSS).
- Không còn `datalist`.

## Phát hiện
| STT | Vị trí | Lỗi | Mức độ | Trạng thái |
|---|---|---|---|---|
| 1 | 69 ô chữ ở Cài đặt, Tuyển sinh, Kế toán, Học viên, Điểm danh… | Không có `maxLength`, máy chủ không giới hạn độ dài | Vừa | **Đã sửa**: bảng chuẩn `FIELD_MAX` trong `validate.ts`; ô nhập tự gắn `maxLength` (mặc định 200 / ô nhiều dòng 1000); máy chủ `str()` chặn theo bảng (lưới an toàn 2000) và báo đúng ô |
| 2 | Ô SĐT học viên, phụ huynh, hồ sơ tuyển sinh, SĐT trung tâm | Gõ chữ hoặc số quá ngắn/dài vẫn lưu | Vừa | **Đã sửa**: 8–15 chữ số, cho phép +, dấu cách, dấu chấm (kiểm ở máy chủ). Dữ liệu hiện có đều hợp lệ |
| 3 | Thêm buổi học bù / buổi thêm | Ô giờ `type="time"` hiện AM/PM theo máy | Vừa | **Đã sửa**: dùng ô chọn giờ 24h như form lớp |
| 4 | Trang Người dùng | Hiện mật khẩu mẫu ngay trên giao diện | Vừa | **Đã sửa**: chỉ nhắc khi chạy dữ liệu thử (`SEED_DEMO=true`), không ghi mật khẩu |
| 5 | Thông báo lỗi database | Thiếu giải nghĩa lỗi P2011 (thiếu ô bắt buộc) | Thấp | **Đã sửa** |
| 6 | Thêm buổi bù / buổi tự thêm | Không kiểm trùng phòng, giáo viên | Cao | **Đã sửa** (commit ec64ca5) |
| 7 | Lớp IM1-2609 và IM2-2612-01 | Trùng phòng P.201 Thứ Hai 07/12, 14/12 (dữ liệu cũ) | Vừa | **Chờ quyết**: đổi phòng hoặc giờ một lớp |
| 8 | Đăng nhập | Không giới hạn số lần đăng nhập sai | Vừa | **Chờ quyết**: đề xuất khóa 15 phút sau 5 lần sai |
| 9 | Xếp lớp | Không kiểm học viên đang học lớp khác cùng giờ | Vừa | **Chờ quyết**: đề xuất cảnh báo (không chặn) khi xếp |
| 10 | Kế toán: Học phí, Chi phí, Sổ quỹ, Ngân hàng; Lớp học; Hồ sơ nhân sự | Chưa chia trang | Thấp | **Chờ quyết**: hiện đã lọc theo kỳ (mặc định tháng) nên số dòng có giới hạn; sổ có số dư lũy kế nên giữ theo kỳ. Chia trang khi chọn "Tất cả" |
| 11 | Số buổi, sĩ số tối đa | Chưa có trần riêng (chỉ trần chung 2 tỷ) | Thấp | **Chờ quyết**: đề xuất 1–1.000 |
| 12 | Cột chữ trong database | Chưa có `@db.VarChar(n)` | Thấp | **Chờ quyết**: cần migration; app đã chặn ở ô nhập và máy chủ |
| 13 | Xóa tài khoản sale đã có hồ sơ/phiếu thu | Báo lỗi chung "dữ liệu liên quan" | Thấp | **Chờ quyết**: đề xuất chặn rõ "đang phụ trách N hồ sơ, hãy khóa tài khoản" |
| 14 | Tìm kiếm | Chưa tìm không dấu (gõ "nguyen" không ra "Nguyễn") | Thấp | **Chờ quyết** |
| 15 | Giáo viên | Xem được danh sách toàn bộ học viên (quyền `student.view`) | Thấp | **Chờ quyết**: có cần giới hạn theo lớp mình dạy không |
| 16 | Lớp HSK1-2611, HSK2-2609, IM1-2609 | Đã có buổi bù tay cho buổi nghỉ, nếu tính lại sẽ dư 1 buổi | — | **Chờ quyết** (đang giữ nguyên) |

## Kiểm tra sau khi sửa
- Build Docker (gồm kiểm tra kiểu) đạt; test 54/54 đạt (thêm test `fieldMax`, `phoneError`).
- localhost:3005: popup Thêm buổi bù hiện ô giờ 24h (08:00–10:00 đúng giá trị), ô ghi chú có giới hạn 500; đóng không lưu. Không thay đổi dữ liệu.

## Trạng thái
Đã rà xong toàn bộ danh sách kiểm. Các mục "Chờ quyết" cần chủ dự án chọn trước khi làm.

## Lượt 2 (12/12/2026) – xử lý danh sách chờ quyết a–j
| Việc | Kết quả |
|---|---|
| a) Trùng phòng P.201 Thứ Hai (IM1-2609 / IM2-2612-01) | Chủ dự án tự đổi phòng/giờ một lớp; lịch học đang hiện ⚠ |
| b) Khóa đăng nhập 5 lần sai / 15 phút | Đã có sẵn (`src/auth.ts`), báo "thử lại sau 15 phút" |
| c) Học viên trùng giờ khi xếp lớp | Đã làm: báo tên lớp + giờ trùng, tick "Vẫn xếp dù trùng giờ" mới cho qua |
| d) Chia trang Kế toán | Đã làm: Học phí, Chi phí, Sổ quỹ, Ngân hàng 50 dòng/trang; tổng tính cả kỳ |
| e) Số buổi, sĩ số | Đã có giới hạn (số buổi 1–300, sĩ số 1–200) – chặt hơn mức 1–1000 |
| f) Giới hạn độ dài ở database | Đã làm: migration `20261212100000_field_limits` (48 cột). Sao lưu trước, thử trên DB riêng, dữ liệu cũ không vượt |
| g) Xóa sale còn hồ sơ | Đã làm: báo số hồ sơ / lượt chốt / đợt nhập, gợi ý KHÓA tài khoản |
| h) Tìm kiếm không dấu | Đã làm: `unaccent` (migration `20261212100100_unaccent`) ở Học viên, Lớp, Tuyển sinh, Học viên đã chốt, Nhân sự |
| i) Giáo viên chỉ xem học viên lớp mình | Đã có sẵn: danh sách và trang chi tiết đều lọc theo lớp giáo viên dạy (server) |
| j) 3 lớp đã bù tay | Giữ nguyên |
