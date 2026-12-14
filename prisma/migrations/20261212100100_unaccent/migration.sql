-- Tìm kiếm không dấu (gõ "nguyen" ra "Nguyễn").
-- Một số dịch vụ database (bản miễn phí / tài khoản không đủ quyền) không cho tạo extension:
-- khi đó chỉ ghi cảnh báo, migration vẫn chạy tiếp; ô tìm kiếm tự chuyển sang tìm có dấu.
DO $$
BEGIN
  CREATE EXTENSION IF NOT EXISTS unaccent;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'Không tạo được extension unaccent (%): tìm kiếm sẽ không bỏ dấu.', SQLERRM;
END $$;
