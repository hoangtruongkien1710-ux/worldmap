#!/bin/sh
set -e
echo "[worldmap] Chạy migration database…"
if ! npx prisma migrate deploy; then
  # Lần deploy trước có thể đã dừng giữa chừng ở migration giới hạn độ dài / unaccent
  # (Prisma ghi "failed" → các lần sau báo P3009 và không chạy nữa). Hai migration này chạy
  # trọn trong 1 giao dịch nên lần lỗi không để lại thay đổi dở: đánh dấu "rolled back" rồi chạy lại.
  echo "[worldmap] Migration lỗi – thử đánh dấu migration hỏng dở và chạy lại…"
  for m in 20261212095900_field_limits_prepare 20261212100000_field_limits 20261212100100_unaccent; do
    npx prisma migrate resolve --rolled-back "$m" >/dev/null 2>&1 && echo "[worldmap]   đã đánh dấu rolled back: $m" || true
  done
  if ! npx prisma migrate deploy; then
    echo "[worldmap] Migration vẫn lỗi. Trạng thái:"
    npx prisma migrate status || true
    exit 1
  fi
fi
if [ "$SEED_DEMO" = "true" ]; then
  echo "[worldmap] Nạp dữ liệu mẫu (SEED_DEMO=true)…"
  npx tsx prisma/seed.ts
fi
exec "$@"
