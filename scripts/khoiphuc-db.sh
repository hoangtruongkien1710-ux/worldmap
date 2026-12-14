#!/usr/bin/env bash
# Khôi phục database từ 1 bản sao lưu .sql.gz
#   scripts/khoiphuc-db.sh <file.sql.gz>               khôi phục vào DB THỬ "worldmap_khoiphuc" (an toàn, để kiểm tra)
#   scripts/khoiphuc-db.sh <file.sql.gz> --that        khôi phục ĐÈ database đang dùng (hỏi xác nhận, sao lưu trước)
set -euo pipefail
cd "$(dirname "$0")/.."
F=${1:?Cách dùng: scripts/khoiphuc-db.sh <file.sql.gz> [--that]}
[ -f "$F" ] || { echo "Không thấy file $F"; exit 1; }
gzip -t "$F" || { echo "File sao lưu hỏng."; exit 1; }
PSQL="docker compose exec -T db psql -U worldmap -v ON_ERROR_STOP=1 -q"

if [ "${2:-}" = "--that" ]; then
  echo "SẼ GHI ĐÈ database đang dùng bằng $F. Mọi dữ liệu nhập sau thời điểm của bản này sẽ mất."
  read -r -p "Gõ KHOI PHUC để tiếp tục: " ok
  [ "$ok" = "KHOI PHUC" ] || { echo "Đã hủy."; exit 1; }
  pm2 stop "$(grep -E '^PM2_NAME=' .env | cut -d= -f2 | tr -d '"' || echo worldmap-edu)" >/dev/null 2>&1 || true
  scripts/saoluu-db.sh
  TARGET=worldmap
  $PSQL -d postgres -c "DROP DATABASE IF EXISTS worldmap_cu" -c "ALTER DATABASE worldmap RENAME TO worldmap_cu" -c "CREATE DATABASE worldmap"
else
  TARGET=worldmap_khoiphuc
  $PSQL -d postgres -c "DROP DATABASE IF EXISTS $TARGET" -c "CREATE DATABASE $TARGET"
fi

gzip -dc "$F" | $PSQL -d "$TARGET" >/dev/null
echo "Đã khôi phục vào database \"$TARGET\". Số dòng một số bảng:"
docker compose exec -T db psql -U worldmap -d "$TARGET" -c 'SELECT (SELECT count(*) FROM "User") nguoi_dung, (SELECT count(*) FROM "Lead") ho_so, (SELECT count(*) FROM "Student") hoc_vien, (SELECT count(*) FROM "JournalEntry") but_toan'
if [ "$TARGET" = worldmap ]; then
  echo "Database cũ được giữ tên worldmap_cu (xóa khi chắc chắn không cần)."
  echo "Bật lại app: pm2 restart <tên pm2>"
else
  echo "Xem xong thì xóa DB thử: docker compose exec -T db psql -U worldmap -d postgres -c 'DROP DATABASE worldmap_khoiphuc'"
fi
