export type Role = "ADMIN" | "MANAGER" | "ACCOUNTANT" | "TEACHER" | "SALE";

export type Action =
  | "workspace.classroom"
  | "workspace.accounting"
  | "class.view"
  | "class.manage"
  | "student.view"
  | "student.manage"
  | "attendance.take"
  | "tuition.view"
  | "tuition.collect"
  | "report.view"
  | "user.manage"
  | "settings.manage"
  | "accounting.view"
  | "accounting.post"
  | "payroll.view"
  | "lead.view" // xem data tuyển sinh, bảng sĩ số (sale xem chung)
  | "lead.work" // ghi nhật ký, đổi trạng thái, chốt khóa, tự thêm học viên chờ
  | "lead.manage"; // nhập data, chia data, xếp lớp

const MATRIX: Record<Role, Action[]> = {
  ADMIN: [
    "workspace.classroom", "workspace.accounting", "class.view", "class.manage", "student.view",
    "student.manage", "attendance.take", "tuition.view", "tuition.collect", "report.view",
    "user.manage", "settings.manage", "accounting.view", "accounting.post", "payroll.view",
    "lead.view", "lead.work", "lead.manage",
  ],
  MANAGER: [
    "workspace.classroom", "class.view", "class.manage", "student.view", "student.manage",
    "attendance.take", "tuition.view", "tuition.collect", "report.view", "lead.view", "lead.work", "lead.manage",
  ],
  ACCOUNTANT: [
    "workspace.classroom", "workspace.accounting", "class.view", "student.view", "tuition.view",
    "tuition.collect", "report.view", "accounting.view", "accounting.post", "payroll.view",
  ],
  TEACHER: ["workspace.classroom", "class.view", "student.view", "attendance.take"],
  SALE: ["workspace.classroom", "lead.view", "lead.work"],
};

export function can(role: Role | undefined | null, action: Action): boolean {
  return !!role && MATRIX[role].includes(action);
}

export const ROLE_LABEL: Record<Role, string> = {
  ADMIN: "Quản trị viên",
  MANAGER: "Quản lý",
  ACCOUNTANT: "Kế toán",
  TEACHER: "Giáo viên",
  SALE: "Sale tuyển sinh",
};
