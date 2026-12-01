# Nhật ký tiến độ (mỗi việc xong ghi 1 dòng, mới nhất ở dưới)

- 2026-11-18: Khung app Next.js + Prisma + PostgreSQL + Docker, đăng nhập, phân quyền 4 vai trò, 2 giao diện.
- 2026-11-18: Khóa học theo bảng giá 2026, 12 lớp, dữ liệu mẫu; khu Kế toán (quỹ, ngân hàng, chi phí, lương, tổng hợp).
- 2026-11-19: Học viên, Học phí, Công nợ, Lịch học tuần; trang chi tiết lớp (4 tab, thu nhiều đợt); popup thêm/sửa/xóa mọi màn.
- 2026-11-19: Báo cáo kế toán 6 loại + kiểm quỹ; bộ lọc dropdown cho Lớp học và Học viên.
- 2026-11-19: Học phí / Công nợ / Báo cáo theo ảnh mẫu, SĐT riêng của học viên, xuất Excel (3ec169e). Đẩy lên GitHub.
- 2026-11-26: Áp dụng kinh nghiệm app mẫu: CLAUDE.md, NHATKY.md, capnhat.sh (pm2), DB_PORT/APP_PORT, .env.example không giá trị thật, .gitignore an toàn.
- 2026-11-26: Sửa giao diện: icon mắt mật khẩu, báo tài khoản bị khóa, báo trùng tên đăng nhập, giới hạn Họ tên 60 ký tự, tài liệu giáo trình (upload/link), cột Học phí ở Học viên (Chưa đóng/Còn nợ/Đã đóng đủ), ô số tiền thu tự định dạng và không vượt số cần đóng.
- 2026-11-26: Form popup giữ nguyên dữ liệu khi lỗi, chỉ tô đỏ + báo ở đúng ô sai; ô tiền (MoneyInput) cảnh báo số âm, tự thêm dấu chấm; máy chủ chặn số âm (int).
- 2026-11-27: Kế toán: sắp xếp theo cột (tăng/giảm/bỏ), thanh thời gian (hôm nay…năm, khoảng ngày), mới nhất trước, sửa chứng từ + hóa đơn mua hàng, trang chi tiết học phí, liên kết giữa sổ/học phí/lương/chi phí, bảng tổng hợp đẹp hơn.
- 2026-11-27: Kế toán: nút Xuất Excel ở Sổ quỹ, Ngân hàng, Học phí, Chi phí, Tổng hợp, Tiền lương (theo thời gian, bộ lọc, sắp xếp đang xem).
- 2026-11-27: Tiền lương theo mẫu kế toán: nhập Excel có xem trước, cột Định mức/Tăng ca/Ngày lễ/Ứng lương, Chốt → Trả lương (+Hủy), sửa/xóa dòng, xuất Excel đúng bố cục mẫu, file mẫu tải về.
- 2026-11-27: Nhập bảng lương: bỏ qua dòng TỔNG CỘNG của file (app tự tính tổng).
- 2026-11-27: Tiền lương: trang Hồ sơ nhân sự (lọc tên/bộ phận/trạng thái), chi tiết từng người (lịch sử lương chính tăng/giảm, ngày công, buổi dạy theo tháng/năm, xuất Excel, sửa thông tin); tên ở bảng lương bấm vào hồ sơ.
- 2026-11-27: Nhân sự: bỏ chữ "chi phí" ở ô Bộ phận, thêm bộ phận mới ngay trong popup (bảng Department; chọn hạch toán 632/6422), lọc/báo cáo/chốt lương theo bộ phận.
- 2026-11-27: Nút In ở mọi trang (PageHeader): xem trước khi in (khổ A4 ngang/dọc), ẩn menu/nút/bộ lọc, bảng không còn thanh cuộn, có dòng ngày in.
- 2026-12-01: Tuyển sinh & Sale: vai trò Sale (mỗi sale một tài khoản), nhập data Excel có xem trước + ghi nguồn/thời gian/tài khoản nhập, chia data theo dải STT, danh sách kiểu Excel, hồ sơ tư vấn + nhật ký, chốt khóa → chờ lớp, sale tự thêm học viên, bảng sĩ số khóa × sale, xếp lớp, cột Sale ở Học viên/Lớp, dữ liệu mẫu 9 sale + 138 hồ sơ.
- 2026-12-01: Tuyển sinh: quét chuột ở cột STT để chọn nhiều dòng (đổi màu) rồi giao nhanh; SĐT bấm để gọi; mọi bộ lọc có nút Bộ lọc thu nhỏ/mở rộng (mặc định thu nhỏ trên điện thoại/màn bé).
- 2026-12-01: Tuyển sinh v2: học phí chốt (DT) theo học viên, bảng sĩ số SL/DT từng sale + Tổng/Đã thanh toán/Công nợ, trang Học viên đã chốt và Khóa học & lớp cho sale, bỏ Môn học, mã khóa/lớp tự tạo (HSK1-2612-01), popup/hồ sơ đẹp hơn (header màu, icon, giãn chữ), mock xếp lớp tối đa 15/lớp.
