# Kinh nghiệm làm app nội bộ & triển khai VPS (rút ra từ app Quản lý dự án và công việc, 11/2026)

Dùng file này làm "bài học sẵn" khi làm app mới. Chép file vào thư mục app mới, rồi bảo AI đọc trước khi bắt đầu.

---

## 1. Bắt đầu một app mới

- **Viết kế hoạch trước (KH.md), duyệt xong mới làm.** Ghi mục tiêu, các phần, phân quyền, quyết định đã chốt. Có mục "Nhật ký tiến độ": mỗi bước xong ghi 1 dòng.
- **Viết CLAUDE.md ngắn (≤ 60 dòng):** kiến trúc, sửa ở đâu, cách chạy / test, quy trình đưa lên VPS, quy tắc bảo mật. AI đọc file này đầu mỗi phiên nên đỡ phải giải thích lại, tiết kiệm token.
- **Mỗi app = 1 thư mục + 1 repo GitHub riêng.** Mở phiên AI ngay trong thư mục app đó, đừng mở ở thư mục khác.
- **Chọn cổng riêng ngay từ đầu** và ghi vào CLAUDE.md. Máy local: 3000 hay bị chiếm, nên dùng 3100, 3101 (thử)… VPS có nhiều app: mỗi app một cổng (app này 3200), database cũng một cổng riêng (app này 5440).
- **Công nghệ đã dùng ổn:** Next.js 15 + PostgreSQL 16 (Docker) + Prisma 6. Chạy được cả local lẫn VPS.

## 2. Bảo mật (luôn làm)

- `.env` **không bao giờ** lên GitHub. Có `.env.example` chỉ chứa tên biến, không chứa giá trị thật.
- `.gitignore` sẵn: `node_modules`, `.next`, `.env`, `*.log`, file khoá Google (`*service-account*.json`, `google-key.json`).
- Không dán mã bot, mật khẩu, khoá vào chat với AI. Chỉ điền thẳng vào `.env`.
- Mã đăng nhập chỉ lưu dạng mã hoá (HMAC), không lưu chữ gốc.
- Dữ liệu từ Google Sheet khác (nhân sự…): làm 1 Web App Apps Script **chỉ trả đúng các cột cần dùng**, có khoá bí mật `?key=`, mã hoá mật khẩu ngay trong Apps Script. Không đọc cột lương / số điện thoại.
- Database chỉ mở trong máy: `127.0.0.1:<cổng>:5432` trong docker-compose, không mở ra internet.
- Trước khi push lần đầu: kiểm tra lịch sử git không có `.env` hay khoá.

## 3. Quy trình làm việc hằng ngày

1. Sửa ở **máy tính (local)** → chạy `npm.cmd run dev` → kiểm tra ở `http://localhost:<cổng>`.
2. Ổn thì commit (AI tự commit ở máy, **không tự push**).
3. Chủ dự án tự `git push origin main`.
4. Trên VPS: `cd ~/<app> && ./capnhat.sh`. Xong, mở app và bấm Ctrl+F5.

**Windows:** PowerShell chặn `npm.ps1`, nên dùng `npm.cmd` (ví dụ `npm.cmd run dev`).

## 4. Triển khai VPS nhanh (làm 1 lần cho mỗi app)

1. Trên VPS: `git clone <repo> ~/<app>`, tạo `.env` riêng cho VPS (cổng DB riêng qua biến `DB_PORT`).
2. `docker compose --env-file .env up -d` (database), `npm install`, `npx prisma migrate deploy`, `npm run build`.
3. Lần đầu chạy `./capnhat.sh`: script tự đăng ký app với **pm2**.
4. Cho pm2 tự chạy khi VPS khởi động lại: `pm2 startup` → chép dòng `sudo …` nó in ra và chạy → `pm2 save`.
5. Kiểm tra: `pm2 list` thấy app "online".

**Script `capnhat.sh` (chép từ app này, sửa tên app / cổng / container) tự làm 7 bước:**
1. Sao lưu DB vào `~/backups` (giữ 14 bản).
2. `git pull --ff-only`.
3. `npm install` khi đổi thư viện.
4. `prisma migrate deploy` khi có migration mới.
5. Build (lỗi thì dừng, app cũ vẫn chạy).
6. `pm2 restart`.
7. Kiểm tra app trả lời 200.

Có `--dry-run` để xem trước. **Script không chạy `docker compose`**, nên database không bị tạo lại.

## 5. Những lỗi đã gặp & cách tránh

| Lỗi | Nguyên nhân | Cách tránh / sửa |
|---|---|---|
| `EADDRINUSE …:3100` | App cũ vẫn chạy ở cổng đó | Tắt terminal cũ (Ctrl+C). Kiểm tra cổng trước khi chạy; không tắt bừa app người khác |
| `node:child_process is not handled` (Build Error) | `instrumentation.ts` import code Node bằng `return` sớm | Đặt import **bên trong** `if (process.env.NEXT_RUNTIME === 'nodejs') { … }` |
| `ENOENT … .next/server/app/route.js` | Nâng cấp Next.js / cài thư viện khi app đang chạy | Ctrl+C → `Remove-Item -Recurse -Force .next` → chạy lại |
| `./capnhat.sh` dừng: "file bị sửa tay" | Sửa trực tiếp file trên VPS (đổi cổng, nâng Next.js) | **Không sửa code trên VPS.** Đưa thay đổi vào code chung (biến môi trường như `DB_PORT`), rồi `git checkout -- <file>` |
| Bật app mới báo cổng bận ngay sau `kill` | Tiến trình cũ chưa kịp thoát | Đợi vài giây, kiểm tra `ss -ltnp \| grep <cổng>`. Dùng pm2 thì không gặp |
| App tắt sau khi VPS khởi động lại | Chạy kiểu "bật tay" (nohup) | Dùng pm2 + `pm2 startup` + `pm2 save` |
| Sao lưu ra file 0 byte | Gõ nhầm tên container (để nguyên chữ mẫu) | Xem tên thật bằng `docker ps`. Script dừng nếu file sao lưu rỗng |
| Lệnh dài bị xuống dòng giữa chừng | Dán lệnh nhiều dòng vào terminal | Mỗi lệnh 1 dòng, gõ xong Enter rồi mới dán lệnh tiếp |
| Gõ `pm2` trên Windows báo không có | Đang ở máy tính chứ không phải VPS (dấu nhắc `PS C:\…`) | Chú ý dấu nhắc: `kiensmee@…:~$` mới là VPS |
| Đăng nhập chậm (bản Apps Script) | Đọc cả bảng Google Sheet mỗi lần | Chuyển sang database thật (PostgreSQL): đăng nhập ~50 ms |

## 6. Kiểm thử an toàn

- **Không thử trên database thật.** Tạo database thử (`smee_test`) trong cùng container, chạy app thử ở cổng khác (3101) với thư mục build riêng (`NEXT_DIST_DIR=.next-test`). Xong thì xoá database thử.
- Có bộ test e2e gọi API thật. Sửa nhỏ thì chỉ chạy phần liên quan.
- Kiểm tra giao diện ở 2 cỡ: laptop 1366×768 và điện thoại 390px.

## 7. Giao diện: những điều người dùng thích

- Bộ lọc gọn: 1 hàng nhanh luôn hiện (Bộ lọc (n), tìm kiếm, chuyển kiểu xem), phần còn lại bấm mới mở. Màn nhỏ mặc định đóng, nhớ trạng thái.
- Lọc ngay ở **tiêu đề cột** (kiểu Excel). Mỗi cột có nút "Bỏ lọc cột này", và có thêm nút "Xóa lọc" tổng.
- Nút thao tác mỗi dòng gom vào **1 nút bút** mở menu có chữ. Đừng xếp nhiều icon dọc.
- Hàng nút đầu màn: chỉ hiện nút chính, nút phụ vào "⋯ Thao tác".
- Nhóm danh sách theo **Dự án → Hạng mục**. Lọc 1 dự án thì hiện tên dự án to cạnh tiêu đề.
- Nhiều link: hiện link đầu + "Xem thêm (N)". Xuất Excel có sheet "Danh sách link" (mỗi link 1 dòng, bấm được) và bật sẵn bộ lọc.
- Lọc nhân viên luôn theo thứ tự **Phòng ban → Nhân viên**.

## 8. Làm việc với AI cho tiết kiệm

- Mở phiên ngay trong thư mục app; có CLAUDE.md + KH.md là AI tự nắm bối cảnh.
- Yêu cầu rõ từng việc, gửi ảnh chụp chỗ cần sửa.
- File lớn: bảo AI "tìm theo tên hàm rồi sửa", không đọc cả file.
- Mỗi việc xong: commit + 1 dòng nhật ký. Hôm sau mở phiên mới vẫn nối tiếp được.

## 9. Cài VPS từ đầu (A–Z, cho app mới)

```
sudo apt update && sudo apt install -y docker.io docker-compose-plugin git curl
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash - && sudo apt install -y nodejs
sudo npm install -g pm2
sudo usermod -aG docker $USER        # đăng xuất / vào lại để có quyền docker
git clone <repo> ~/<app> && cd ~/<app>
cp .env.example .env && nano .env    # điền mật khẩu DB, DB_PORT, khoá bí mật…
docker compose --env-file .env up -d
npm install && npx prisma migrate deploy && npm run build
./capnhat.sh                         # lần đầu: đăng ký pm2
pm2 startup                          # chép dòng sudo … nó in ra và chạy
pm2 save
```

- Mở cổng app trên tường lửa (nếu có): `sudo ufw allow <cổng>/tcp`. **Không mở cổng database.**
- Nên có **tên miền + HTTPS**: dùng Caddy (tự lấy chứng chỉ). Ví dụ file Caddyfile:
  `app.tenmien.vn { reverse_proxy 127.0.0.1:<cổng> }`
- **Sao lưu tự động hằng ngày** (`crontab -e`), giữ 14 ngày:
  `0 2 * * * docker exec <container_db> pg_dump -U <user> <db> > ~/backups/daily_$(date +\%F).sql && find ~/backups -name 'daily_*.sql' -mtime +14 -delete`
- Kiểm tra app sống: `curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:<cổng>/` phải ra 200.

## 10. An toàn khi làm việc

- **Che token / mật khẩu / mã đăng nhập trước khi chụp màn hình gửi AI.** Nếu lỡ lộ: thu hồi và tạo mã mới ngay (ví dụ đổi token bot Telegram ở BotFather).
- Phân quyền luôn **kiểm tra ở máy chủ**, không chỉ ẩn nút trên giao diện.
- Luôn sao lưu DB trước khi cập nhật (capnhat.sh tự làm).
- Thao tác không hoàn tác được (xoá DB, "Làm trắng dữ liệu", `docker compose down -v`, `prisma migrate reset`): hỏi lại trước khi làm.

## 11. Nên làm sớm cho app sau

- Ngay từ đầu: `capnhat.sh`, pm2, `DB_PORT` trong `.env`, cron sao lưu hằng ngày.
- Tên miền + HTTPS trước khi gửi link cho người ngoài.
- Một quy tắc tính số liệu dùng chung mọi nơi (màn hình, báo cáo, Excel). Ví dụ: "Công việc khác" = 1 sản phẩm / kết quả. Tránh mỗi chỗ tính một kiểu.
- (Tuỳ chọn) Dockerfile cho app, nếu muốn chạy app cũng bằng Docker.

## 12. Mẫu prompt khởi đầu cho app mới

```
Tôi muốn làm app <tên app> cho công ty: <mô tả ngắn, ai dùng, chức năng chính>.
Công nghệ: Next.js 15 + PostgreSQL 16 (Docker) + Prisma, chạy local trước rồi lên VPS bằng pm2.
Đọc kinhnghiemapp.md trước. Hãy:
1) Viết KH.md (kế hoạch, phân quyền, giai đoạn) và CLAUDE.md ngắn, chờ tôi duyệt rồi mới code.
2) Dùng cổng app <cổng>, DB_PORT <cổng DB>, có .env.example, capnhat.sh, .gitignore an toàn.
3) Mỗi bước xong: commit ở máy, ghi 1 dòng Nhật ký trong KH.md, không push.
Trả lời bằng tiếng Việt, ngắn gọn.
```

---

## 13. Kinh nghiệm từ app WorldMap EDU – quản lý lớp học (12/2026)

Các lỗi do chủ dự án và tester báo khi dùng thử, kèm cách sửa đã làm. Khi làm app mới, đi qua danh sách này **trước khi giao cho tester**.

### 13.1 Ô nhập liệu (form)
| Lỗi tester báo | Cách làm đúng |
|---|---|
| Lưu không được nhưng chỉ báo "không thành công" | Máy chủ giải nghĩa lỗi (trùng mã, thiếu dữ liệu, quá dài…) bằng tiếng Việt và tô đỏ **đúng ô sai**. Một hàm chung (`run()` + `explain()`). |
| Lỗi xong form bị xóa trắng | Form giữ nguyên dữ liệu đã gõ khi lỗi. |
| Ô chữ không giới hạn độ dài | Mọi ô chữ có `maxLength` **và** máy chủ kiểm lại: họ tên 40, tên phòng 30, tên chương trình 40, mã 2–10, lý do/ghi chú 200. Có bộ đếm n/200 với ô dài. |
| Gõ 2 dấu cách liền nhau, dấu cách đầu/cuối | Báo ngay khi gõ, máy chủ tự bỏ dấu cách đầu/cuối và chặn 2 dấu cách liền. Mật khẩu không cho dấu cách. |
| Ô số nhận số âm, số quá lớn | Chặn âm, giới hạn trên; ô tiền tự thêm dấu chấm nghìn, không cho vượt số phải thu. |
| Ô giờ hiện AM/PM | `input type="time"` theo cài đặt máy → dùng 2 ô chọn giờ 00–23 + phút. |
| Ô có mũi tên sổ xuống nhưng gõ tự do (`datalist`) gây hiểu nhầm | Dùng nút gợi ý bấm chọn (bấm nút khác để đổi) + ô gõ tự do. |
| Trùng tên đăng nhập / mã lớp chỉ báo lỗi chung | Kiểm tra trùng trước khi lưu, nói rõ "mã … đã có". |
| Mã tự sinh không khớp tên hiển thị (tên "K2612", mã "HSK1-2612-01") | Tên mặc định chứa đúng mã; thông báo sau khi tạo ghi rõ mã. |

### 13.2 Danh sách, bảng, báo cáo
- Danh sách nào có thể dài (người dùng, học viên, đợt nhập…) đều **phân trang** ngay từ đầu (20–50/trang).
- Mã có dấu cách trong đường dẫn gây 404 → luôn `encodeURIComponent`.
- Bảng tổng hợp: **hỏi rõ cách tính trước** (theo khóa hay theo lớp, có cộng người đang chờ không). Đổi cách tính phải giữ tổng cuối khớp số cũ và Excel phải cùng cấu trúc màn hình.
- Người dùng thích bảng gọn: mỗi ô ít chữ, tô màu cả hàng thay cho cột chữ cảnh báo, nút thao tác chính đặt ở cột đầu cố định khi cuộn ngang.
- Bộ lọc nhớ lựa chọn, có nút Bỏ lọc.

### 13.3 Lịch học, điểm danh
- Chặn trùng **phòng và giáo viên** ở MỌI chỗ sinh buổi học: tạo lớp, sửa lớp, thêm buổi bù/buổi thêm, buổi tự thêm. So theo **ngày cụ thể**, giờ giao nhau (19:30 kết thúc – 19:30 bắt đầu không tính trùng). Đánh dấu ⚠ buổi trùng có sẵn trong dữ liệu cũ.
- Lớp có số buổi cố định: ngày kết thúc = ngày buổi thứ N theo lịch tuần, **bỏ qua buổi nghỉ**; đổi lịch thì tính lại. Cẩn thận đếm đôi khi vừa tự bù vừa thêm buổi bù tay.
- Điểm danh phải **sửa được sau khi lưu**, bấm thẳng vào ô của từng học viên; menu ⋮ của buổi phải có hành động chính (Điểm danh / Sửa điểm danh), không chỉ "Cho nghỉ".
- Không ẩn dữ liệu theo ngưỡng tự đặt (ví dụ ẩn lớp ít buổi) nếu chủ dự án chưa xác nhận.

### 13.4 Quy trình làm với tester
- Tester gửi bảng (STT, màn hình, mô tả, mong muốn). Làm lần lượt, báo lại từng STT: đã sửa thế nào / vốn đã đúng.
- Yêu cầu mơ hồ → hỏi lại kèm ví dụ số liệu cụ thể trước khi đổi cách tính.
- Thử trên dữ liệu thử; tạo bản ghi thử thì xóa ngay sau khi thử. Sửa dữ liệu hàng loạt: **sao lưu DB trước**, chạy trong 1 giao dịch, báo bảng trước/sau.
- Có test tự động cho logic tính (ngày kết thúc, trùng lịch, kiểm tra tên…), chạy lại sau mỗi lần sửa.

### 13.5 Máy Windows + AI
- Ghi file bằng UTF-8 không BOM; file có xuống dòng CRLF làm lệnh thay chữ không khớp → đổi về LF trước khi sửa.
- Chuỗi tiếng Việt có dấu ngoặc kép cong “ ” trong lệnh PowerShell gây lỗi cú pháp → dùng ngoặc đơn.
- Docker Desktop tắt thì mọi lệnh `docker compose` lỗi: bật Docker Desktop trước.

### 13.6 Danh sách kiểm tra thêm (nên rà cho mọi app)
1. Mọi thao tác ghi kiểm quyền ở máy chủ; giáo viên chỉ thao tác lớp mình; không tin `id` gửi lên.
2. Nút Lưu khóa lại khi đang lưu (chống bấm 2 lần); ràng buộc duy nhất ở database.
3. Ngày giờ theo giờ Việt Nam; kiểm ngày kết thúc ≥ ngày bắt đầu; ngày không hợp lệ.
4. Xóa bản ghi đã có dữ liệu liên quan (học phí, điểm danh) phải chặn hoặc chỉ cho "kết thúc/ẩn".
5. Xuất Excel: ô bắt đầu bằng `= + - @` phải thêm dấu `'` để tránh chạy công thức.
6. Tìm kiếm tiếng Việt không phân biệt hoa/thường (tốt hơn: không dấu).
7. Trạng thái rỗng có hướng dẫn; trang không tồn tại báo 404 thân thiện.
8. Giao diện 1366×768 và 390px: bảng cuộn ngang, cột chính cố định, popup không tràn.
9. Mọi thay đổi quan trọng ghi nhật ký thao tác (ai, lúc nào, sửa gì).
10. Sao lưu tự động hằng ngày và **thử khôi phục** ít nhất một lần.

### 13.7 Bổ sung (vấn đề → nguyên nhân → cách xử lý)
- **Lỗi chung khi gõ số quá lớn** → số vượt Int32 của PostgreSQL → máy chủ giới hạn ≤ 2 tỷ, ô nhập có `max`.
- **Lỗi Prisma hiện nguyên văn** → không dịch mã lỗi → dịch P2000 (quá dài), P2002 (trùng), P2003 (đang được dùng ở chỗ khác), P2011 (thiếu dữ liệu), P2020 (giá trị ngoài khoảng), P2025 (không tìm thấy); lỗi lạ ghi log máy chủ.
- **Link tài liệu chạy được `javascript:`** → không kiểm giao thức → chỉ nhận `http://` / `https://`.
- **Tổng chỉ tính trang đang xem** → cộng trên mảng đã cắt trang → tính tổng trên toàn bộ kết quả lọc; giữ bộ lọc khi chuyển trang.
- **Cột cố định bị chữ chạy đè** → cột `sticky` nền trong suốt → cột cố định luôn có nền đặc.
- **Học viên vào 2 lớp cùng giờ** → chỉ kiểm phòng/giáo viên → nên kiểm cả lịch của học viên khi xếp lớp.
- **Hai nơi cùng sửa một việc (bản cloud và bản máy) sinh 2 bản lệch nhau** → nguồn chuẩn là máy; chuyển bản bằng commit/patch, không ghi đè.
- **Dữ liệu thử ghi đè dữ liệu thật** → seed có `SEED_DEMO=true` xóa và tạo lại dữ liệu → tuyệt đối không bật ở dữ liệu thật.
- **Lộ bí mật** → repo có thể công khai → không để mật khẩu thật, khoá trong code; mật khẩu mẫu không hiện trên giao diện bản thật.
- **Đăng nhập sai nhiều lần / hết phiên** → nên giới hạn số lần thử, hết phiên khi đang gõ form thì báo đăng nhập lại mà không mất dữ liệu.
- **XSS** → hiển thị chữ người dùng nhập bằng HTML thô → React tự chống, tránh `dangerouslySetInnerHTML`.
- **Excel mất số 0 đầu SĐT, lỗi dấu** → ghi SĐT dạng chữ; dùng thư viện xuất xlsx có UTF-8.
- **Truy vấn chậm** → truy vấn trong vòng lặp (N+1), tải cả bảng → gom truy vấn, có chỉ mục, phân trang ở database.

---

## 14. TIÊU CHUẨN BẮT BUỘC cho mọi app (áp dụng từ WorldMap EDU)

Mỗi quy tắc áp ở **3 lớp**: ô nhập (HTML `maxLength`, báo ngay khi gõ) → máy chủ (`src/lib/validate.ts` + `str()`/`int()` trong `actions/util.ts`) → cột database (`@db.VarChar(n)` khi làm migration mới).

### 14.1 Bảng chuẩn ô nhập
| Loại ô | Tối thiểu – tối đa | Ký tự / định dạng | Ghi chú |
|---|---|---|---|
| Họ tên người | 1–40 | chữ, dấu cách đơn | không 2 dấu cách liền, bỏ dấu cách đầu/cuối |
| Tên đăng nhập | 3–40 | a–z, 0–9, `.` `_` | không dấu, không dấu cách, không trùng |
| Mật khẩu | ≥ 8 | không dấu cách | có nút mắt xem mật khẩu |
| Mã lớp / mã khóa | 2–30 / 2–10 | A–Z, 0–9, `-` | tự sinh, không trùng; tên mặc định chứa mã |
| Tên phòng | 1–30 | chữ, số | |
| Tên chương trình | 1–40 | | |
| Tên khác (khóa, nhà cung cấp, tài khoản) | 1–100 | | |
| Ghi chú, lý do, kết quả, mô tả chứng từ | 0–200 | | có bộ đếm n/200 với ô nhiều dòng |
| Nội dung dạy, bài tập | 0–500 | | |
| Địa chỉ | 0–200 | | |
| Số điện thoại | 8–15 chữ số | `0–9`, `+` đầu, dấu cách, dấu chấm | lưu và xuất Excel dạng chữ (giữ số 0 đầu) |
| Email | 0–100 | đúng dạng email | |
| Link / URL | 0–500 | chỉ `http://` hoặc `https://` | không nhận `javascript:` |
| Số tiền | 0 – 2.000.000.000 | số nguyên VND | tự thêm dấu chấm nghìn, không âm, không vượt số phải thu |
| Số buổi, sĩ số | 1 – 1.000 | số nguyên | |
| Số giờ mỗi buổi | 0,5 – 12 | | |
| Giờ học | 00:00 – 23:59 | chọn giờ 24h (không dùng `type="time"`) | giờ kết thúc > giờ bắt đầu |
| Ngày | | `yyyy-MM-dd`, giờ Việt Nam | ngày kết thúc ≥ ngày bắt đầu |
| Ô chữ chưa khai báo | ô 1 dòng 200, nhiều dòng 1000 | | máy chủ chặn > 2000 |

### 14.2 Chuẩn thông báo lỗi
- Tiếng Việt, nói rõ **ô nào – sai gì – sửa thế nào**, ví dụ: "Tên phòng tối đa 30 ký tự (đang có 35)".
- Báo ngay khi gõ (độ dài, 2 dấu cách, định dạng); máy chủ kiểm lại khi lưu và tô đỏ đúng ô, đưa con trỏ tới ô đó, giữ nguyên dữ liệu đã gõ.
- Không bao giờ hiện "Có lỗi khi lưu" trống trơn: dịch mã lỗi database; lỗi lạ ghi log máy chủ và bảo người dùng chụp màn hình.

### 14.3 Các chuẩn khác
- **Phân trang:** danh sách có thể > 50 dòng phải chia trang (20–50/trang) ở database (`skip/take`); số tổng và thống kê tính trên toàn bộ kết quả lọc; giữ bộ lọc khi chuyển trang. Sổ có số dư lũy kế thì lọc theo kỳ thay cho chia trang.
- **Xung đột lịch:** kiểm trùng phòng và giáo viên ở mọi chỗ tạo/sửa buổi học, so theo ngày cụ thể và giờ giao nhau; buổi tự sinh bị trùng thì cảnh báo; đánh dấu ⚠ buổi trùng trên lịch.
- **Quyền:** mọi server action và đường dẫn tải file kiểm quyền ở máy chủ; giáo viên chỉ thao tác lớp mình, sale chỉ sửa hồ sơ của mình; không tin id gửi từ trình duyệt.
- **Xóa:** luôn hỏi xác nhận, ghi rõ "không hoàn tác được"; bản ghi đã có dữ liệu liên quan (điểm danh, học phí, chứng từ) thì chặn xóa, gợi ý "kết thúc/khóa/ẩn".
- **Nhật ký thao tác:** mọi thêm/sửa/xóa quan trọng ghi `audit(ai, hành động, đối tượng, chi tiết)`.
- **Xuất Excel:** cùng cấu trúc và bộ lọc với màn hình; chữ ghi dạng chuỗi (không chạy công thức, giữ số 0 đầu SĐT); có dòng tổng; tên file có ngày.
- **Chống bấm 2 lần:** nút Lưu khóa khi đang lưu; ràng buộc duy nhất ở database.

### 14.4 Checklist trước khi báo "xong" một màn hình / form
1. Mọi ô chữ có giới hạn theo bảng 14.1, máy chủ kiểm lại.
2. Thử lưu với: ô trống, quá dài, 2 dấu cách, số âm, số quá lớn, ngày ngược → đều báo đúng ô.
3. Thử bằng tài khoản không có quyền (giáo viên, sale) → không thấy nút và máy chủ cũng chặn.
4. Danh sách có phân trang; tổng khớp khi đổi trang.
5. Xem ở 1366×768 và 390px: không tràn, cột chính cố định có nền.
6. Xuất Excel mở được, số liệu khớp màn hình.
7. Có test tự động nếu có logic tính (tiền, ngày, trùng lịch).
8. Ghi 1 dòng NHATKY, commit nhỏ.
