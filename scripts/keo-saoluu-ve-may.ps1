# Kéo bản sao lưu database từ VPS về máy tính (bản sao NGOÀI VPS).
#   powershell -ExecutionPolicy Bypass -File scripts\keo-saoluu-ve-may.ps1
# Dùng SSH alias "worldmap-vps" (khoá ~/.ssh/worldmap_vps). Chỉ chép bản chưa có, giữ 30 bản mới nhất.
# Kết quả ghi vào <thư mục>\keo-ve.log; có bản lỗi/không mới thì ghi CANH-BAO.txt.
param(
  [string]$Dich = (Join-Path $PSScriptRoot "..\..\sao-luu-vps"),
  [int]$Giu = 30
)
$ErrorActionPreference = "Stop"
New-Item -ItemType Directory -Force -Path $Dich | Out-Null
$Dich = (Resolve-Path $Dich).Path
$log = Join-Path $Dich "keo-ve.log"
$warn = Join-Path $Dich "CANH-BAO.txt"
function Ghi($s) { "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') $s" | Add-Content -Encoding utf8 $log }

try {
  # Lệnh gửi sang VPS không dùng dấu nháy kép / dấu # (PowerShell 5 làm hỏng khi truyền cho ssh).
  $ds = & ssh -o BatchMode=yes -o ConnectTimeout=20 worldmap-vps 'ls -1 ~/worldmap-edu-backups/ngay ~/worldmap-edu-backups/tuan; echo SEP_SEP; cat ~/worldmap-edu-backups/TRANG-THAI'
  if ($LASTEXITCODE -ne 0) { throw "Không kết nối được VPS (ssh worldmap-vps)." }
  $tachIdx = [array]::IndexOf($ds, "SEP_SEP")
  if ($tachIdx -lt 0) { throw "VPS trả về dữ liệu không đúng dạng." }
  $files = $ds[0..($tachIdx - 1)] | Where-Object { $_ -match '^worldmap-edu_[0-9_-]+\.sql\.gz$' } | Sort-Object -Unique
  $trangThai = if ($tachIdx + 1 -lt $ds.Length) { ($ds[($tachIdx + 1)..($ds.Length - 1)] -join " ").Trim() } else { "" }
  $moi = 0
  foreach ($f in $files) {
    $local = Join-Path $Dich $f
    if (Test-Path $local) { continue }
    & scp -q -o BatchMode=yes "worldmap-vps:~/worldmap-edu-backups/ngay/$f" "$local.tmp" 2>$null
    if ($LASTEXITCODE -ne 0) { & scp -q -o BatchMode=yes "worldmap-vps:~/worldmap-edu-backups/tuan/$f" "$local.tmp" 2>$null }
    if ($LASTEXITCODE -ne 0 -or -not (Test-Path "$local.tmp")) { throw "Không tải được $f" }
    # Kiểm tra file gzip: 2 byte đầu 1F 8B và không rỗng
    $b = [System.IO.File]::ReadAllBytes("$local.tmp")
    if ($b.Length -lt 100 -or $b[0] -ne 0x1F -or $b[1] -ne 0x8B) { Remove-Item "$local.tmp"; throw "File $f tải về bị hỏng" }
    Move-Item "$local.tmp" $local
    $moi++
  }
  Get-ChildItem $Dich -Filter "worldmap-edu_*.sql.gz" | Sort-Object Name -Descending | Select-Object -Skip $Giu | Remove-Item
  $newest = Get-ChildItem $Dich -Filter "worldmap-edu_*.sql.gz" | Sort-Object LastWriteTime -Descending | Select-Object -First 1
  Ghi "OK: tải thêm $moi bản; VPS báo: $trangThai"
  if (-not $trangThai.StartsWith("OK")) { "VPS báo sao lưu lỗi: $trangThai ($(Get-Date))" | Set-Content -Encoding utf8 $warn }
  elseif (Test-Path $warn) { Remove-Item $warn }
  Write-Output "Đã kéo $moi bản mới về $Dich (mới nhất: $($newest.Name))"
} catch {
  Ghi "LỖI: $($_.Exception.Message)"
  "Kéo sao lưu từ VPS lỗi: $($_.Exception.Message) ($(Get-Date))" | Set-Content -Encoding utf8 $warn
  Write-Error $_.Exception.Message
  exit 1
}
