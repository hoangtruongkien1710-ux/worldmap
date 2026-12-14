#!/usr/bin/env bash
# Sao lưu database WorldMap EDU (chạy hằng ngày bằng cron của user, không cần sudo).
#   scripts/saoluu-db.sh            sao lưu 1 bản ngay
# Giữ 14 bản ngày + 8 bản tuần (bản Chủ nhật) trong $BACKUP_DIR (mặc định ~/worldmap-edu-backups).
# Mỗi bản được kiểm tra: giải nén được, có dòng kết thúc của pg_dump, có bảng User. Kết quả ghi
# vào saoluu.log; lần gần nhất thành công/lỗi ghi ở file TRANG-THAI để xem nhanh.
set -euo pipefail
cd "$(dirname "$0")/.."
env_get() { grep -E "^$1=" .env 2>/dev/null | tail -1 | cut -d= -f2- | tr -d '"' || true; }
BACKUP_DIR=$(env_get BACKUP_DIR); BACKUP_DIR=${BACKUP_DIR:-$HOME/worldmap-edu-backups}
BACKUP_DIR=${BACKUP_DIR/#\~/$HOME}
KEEP_DAYS=14; KEEP_WEEKS=8
umask 077
mkdir -p "$BACKUP_DIR/ngay" "$BACKUP_DIR/tuan"
chmod 700 "$BACKUP_DIR"
LOG="$BACKUP_DIR/saoluu.log"
NOW=$(date +%F_%H%M)
FILE="$BACKUP_DIR/ngay/worldmap-edu_$NOW.sql.gz"
fail() { echo "$(date '+%F %T') LỖI: $*" | tee -a "$LOG" >&2; echo "LỖI $(date '+%F %T'): $*" > "$BACKUP_DIR/TRANG-THAI"; rm -f "$FILE.tmp"; exit 1; }

docker compose exec -T db pg_dump -U worldmap -d worldmap --no-owner | gzip -9 > "$FILE.tmp" || fail "pg_dump không chạy được (database có đang bật? docker compose ps)"
gzip -t "$FILE.tmp" || fail "file nén hỏng"
TAIL=$(gzip -dc "$FILE.tmp" | tail -c 2000 || true)
echo "$TAIL" | grep -q "PostgreSQL database dump complete" || fail "bản sao lưu bị cắt giữa chừng"
grep -q 'CREATE TABLE public."User"' <(gzip -dc "$FILE.tmp") || fail "bản sao lưu không có bảng User"
mv "$FILE.tmp" "$FILE"
SIZE=$(du -h "$FILE" | cut -f1)

# Bản tuần: Chủ nhật chép thêm 1 bản sang thư mục tuan/
if [ "$(date +%u)" = 7 ]; then cp "$FILE" "$BACKUP_DIR/tuan/"; fi
prune() { find "$1" -maxdepth 1 -name 'worldmap-edu_*.sql.gz' -printf '%T@ %p\n' | sort -rn | tail -n +$(($2 + 1)) | cut -d' ' -f2- | xargs -r rm -f; }
prune "$BACKUP_DIR/ngay" "$KEEP_DAYS"
prune "$BACKUP_DIR/tuan" "$KEEP_WEEKS"

echo "$(date '+%F %T') OK $FILE ($SIZE)" >> "$LOG"
echo "OK $(date '+%F %T'): $(basename "$FILE") ($SIZE)" > "$BACKUP_DIR/TRANG-THAI"
echo "Đã sao lưu: $FILE ($SIZE)"
