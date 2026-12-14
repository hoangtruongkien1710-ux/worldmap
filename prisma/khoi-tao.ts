/**
 * Khởi tạo database SẠCH cho dùng thật (không dữ liệu mẫu):
 *   - 1 cơ sở, hệ thống tài khoản kế toán, khoản mục thu chi chuẩn;
 *   - tài khoản Quản trị viên đầu tiên (chỉ khi chưa có quản trị viên nào).
 * Chạy: npm run khoi-tao            (hỏi tên đăng nhập, họ tên, mật khẩu – mật khẩu không hiện khi gõ)
 *       npm run khoi-tao -- --hien  (mật khẩu hiện rõ khi gõ, để tự kiểm tra)
 * Chạy lại an toàn: không tạo trùng, không đụng dữ liệu đã có.
 */
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { createInterface } from "node:readline";
import { CHART_OF_ACCOUNTS } from "../src/lib/accounting/posting";
import { CATEGORIES } from "./seed-accounting";

const db = new PrismaClient();
const SHOW = process.argv.includes("--hien");

// Một readline duy nhất cho cả phiên (dùng được cả khi gõ tay lẫn khi dẫn dữ liệu vào).
const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: process.stdin.isTTY ?? false });
let muted = false;
const out = rl as unknown as { _writeToOutput: (s: string) => void; output: NodeJS.WriteStream };
out._writeToOutput = (s: string) => { if (!muted || s.includes("\n")) out.output.write(muted ? "\n" : s); };

// Hàng đợi dòng nhập: dùng được cả khi gõ tay lẫn khi dẫn dữ liệu vào (dòng đến trước câu hỏi vẫn giữ).
const queue: string[] = [];
let waiter: ((l: string | null) => void) | null = null;
let closed = false;
rl.on("line", (l) => { if (process.stdin.isTTY) return; if (waiter) { const w = waiter; waiter = null; w(l); } else queue.push(l); });
rl.on("close", () => { closed = true; if (waiter) { const w = waiter; waiter = null; w(null); } });

function ask(q: string, hidden = false): Promise<string> {
  if (process.stdin.isTTY) {
    // Gõ tay: readline tự vẽ câu hỏi; tắt hiện ký tự sau khi câu hỏi đã in (mật khẩu).
    return new Promise((resolve, reject) => {
      if (closed) return reject(new Error("Chưa nhập đủ thông tin."));
      rl.question(q, (a) => { muted = false; resolve(a.trim()); });
      muted = hidden;
    });
  }
  out.output.write(q);
  muted = hidden; // mật khẩu: không in ký tự ra màn hình
  return new Promise((resolve, reject) => {
    const done = (l: string | null) => {
      muted = false;
      if (hidden && !process.stdin.isTTY) out.output.write("\n");
      if (l === null) reject(new Error("Chưa nhập đủ thông tin."));
      else resolve(l.trim());
    };
    if (queue.length) done(queue.shift()!);
    else if (closed) done(null);
    else waiter = done;
  });
}

async function main() {
  if (process.env.SEED_DEMO === "true") console.warn("Cảnh báo: SEED_DEMO=true – lần khởi động sau app sẽ nạp dữ liệu mẫu.");

  const branch = (await db.branch.findFirst()) ?? (await db.branch.create({ data: { code: "WM01", name: "WorldMap EDU", address: "(cập nhật địa chỉ)" } }));
  for (const a of CHART_OF_ACCOUNTS) await db.ledgerAccount.upsert({ where: { code: a.code }, update: {}, create: a });
  for (const [i, c] of CATEGORIES.entries()) await db.txnCategory.upsert({ where: { code: c.code }, update: {}, create: { ...c, order: i } });
  console.log(`Cơ sở: ${branch.name} · ${CHART_OF_ACCOUNTS.length} tài khoản kế toán · ${CATEGORIES.length} khoản mục thu chi.`);

  if (await db.user.count({ where: { role: "ADMIN", active: true } })) {
    console.log("Đã có Quản trị viên – không tạo thêm. Đổi/đặt lại mật khẩu trong trang Người dùng.");
    return;
  }
  console.log("Tạo tài khoản Quản trị viên đầu tiên:");
  if (SHOW) console.log("  (Mật khẩu sẽ HIỆN khi gõ: chú ý không ai nhìn màn hình; xong thì gõ lệnh clear để xóa màn hình.)");
  const username = (await ask("  Tên đăng nhập: ")).toLowerCase();
  if (!/^[a-z0-9._-]{3,40}$/.test(username)) throw new Error("Tên đăng nhập 3–40 ký tự: chữ thường không dấu, số, . _ -");
  const fullName = await ask("  Họ tên: ");
  if (!fullName || fullName.length > 60) throw new Error("Họ tên 1–60 ký tự.");
  const pw = await ask("  Mật khẩu (ít nhất 10 ký tự): ", !SHOW);
  if (pw.length < 10 || /\s/.test(pw)) throw new Error("Mật khẩu ít nhất 10 ký tự, không có dấu cách.");
  if ((await ask("  Gõ lại mật khẩu: ", !SHOW)) !== pw) throw new Error("Hai lần gõ mật khẩu không khớp.");
  if (await db.user.findUnique({ where: { username } })) throw new Error("Tên đăng nhập đã tồn tại.");
  await db.user.create({ data: { username, fullName, role: "ADMIN", passwordHash: await bcrypt.hash(pw, 10), branchId: branch.id } });
  console.log(`Đã tạo Quản trị viên "${username}". Đăng nhập rồi vào Cài đặt để nhập thông tin trung tâm, tài khoản ngân hàng, khóa học.`);
}

main()
  .catch((e) => { console.error("Lỗi:", e instanceof Error ? e.message : e); process.exitCode = 1; })
  .finally(() => { rl.close(); return db.$disconnect(); });
