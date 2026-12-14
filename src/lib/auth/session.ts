import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { can, type Action, type Role } from "./permissions";

/**
 * Người dùng hiện tại, đọc lại trạng thái + vai trò từ database mỗi lần
 * (phiên đăng nhập JWT giữ 12 giờ: khóa tài khoản / đổi vai trò phải có hiệu lực ngay). Bị khóa → null.
 */
export async function currentUser() {
  const session = await auth();
  if (!session?.user?.id) return null;
  const u = await db.user.findUnique({ where: { id: session.user.id }, select: { active: true, role: true, fullName: true } });
  if (!u?.active) return null;
  return { ...session.user, role: u.role as Role, fullName: u.fullName };
}

/** Lấy người dùng hiện tại, bắt buộc đăng nhập (dùng trong Server Component / Server Action). */
export async function requireUser() {
  const user = await currentUser();
  if (!user) redirect("/dang-nhap");
  return user;
}

/** Bắt buộc có quyền; nếu không thì ném lỗi (Server Action) – luôn kiểm tra ở server. */
export async function requirePermission(action: Action) {
  const user = await requireUser();
  if (!can(user.role, action)) throw new Error("Bạn không có quyền thực hiện thao tác này.");
  return user;
}

/** Dùng trong trang: không đủ quyền thì quay về trang chủ. */
export async function guardPage(action: Action) {
  const user = await requireUser();
  if (!can(user.role, action)) redirect("/?loi=khong-co-quyen");
  return user;
}
