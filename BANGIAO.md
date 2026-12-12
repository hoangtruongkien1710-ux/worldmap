# Bàn giao cho AI tiếp theo (cập nhật 12/12/2026)

Đọc theo thứ tự: `CLAUDE.md` (quy tắc, cổng, cách chạy) → file này → `NHATKY.md` (lịch sử từng thay đổi) → `../kehoach.md`.

## Trạng thái
- Nhánh `main` ở máy. GitHub (`origin/main`) đang ở `ad5c958`. Ở máy có thêm các commit chưa push (xem `git log origin/main..main`). Chủ dự án tự push (`git push origin main`), hoặc AI push khi được yêu cầu rõ.
- App chạy bằng Docker ở http://localhost:3005 (`docker compose up -d --build`). Tài khoản thử `admin` / `Worldmap@2026` (chỉ dữ liệu mẫu).
- Máy không có `node_modules`: kiểm tra kiểu khi build Docker; chạy test bằng container `node:22-alpine` (copy mã vào thư mục tạm, `npm ci`, `npx vitest run`).
- `capnhat.sh` hiện "đã sửa" chỉ vì khác xuống dòng/quyền file: để nguyên, không commit.

## Quy tắc đã chốt với chủ dự án
- Họ tên người ≤ 40 ký tự; mọi ô chữ không được 2 dấu cách liền nhau (form + máy chủ, `src/lib/validate.ts`, `str()` trong `src/lib/actions/util.ts`); mật khẩu không có dấu cách.
- Lỗi khi lưu phải nói rõ nguyên nhân (`explain()` trong `util.ts`), không dùng câu chung chung.
- Tạo/sửa lớp: chặn trùng phòng và trùng giáo viên cùng giờ (`checkConflicts` trong `src/lib/actions/classes.ts`); giờ học chọn kiểu 24h (`src/components/ui/time-24.tsx`).
- Tài liệu khóa học chỉ gắn link, không tải file.
- Danh sách dài phải chia trang (`src/components/ui/pager.tsx`).
- Popup xếp lớp dùng chung: `src/components/tuyen-sinh/place-button.tsx`.
- Lịch học hiện mọi lớp, không lọc theo số buổi (chủ dự án chốt 12/12).
- Điểm danh: bấm thẳng vào ô của từng học viên để sửa (`src/components/classes/attendance-cell.tsx`, action `setAttendanceOne`).

## Còn chờ chủ dự án
- Push các commit mới lên GitHub.
