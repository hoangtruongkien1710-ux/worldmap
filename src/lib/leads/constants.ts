/** Giá trị cố định cho phân hệ Tuyển sinh (giữ đúng các danh sách trong file Excel mẫu). */
export const LEAD_STATUS = ["NEW", "UNREACHABLE", "CONSULTED", "TRIAL_BOOKED", "TRIAL_DONE", "REGISTERED", "POSTPONED", "DROPPED"] as const;
export type LeadStatusKey = (typeof LEAD_STATUS)[number];

export const STATUS_LABEL: Record<LeadStatusKey, string> = {
  NEW: "Mới tiếp nhận", UNREACHABLE: "Chưa liên hệ được", CONSULTED: "Đã tư vấn", TRIAL_BOOKED: "Hẹn học thử",
  TRIAL_DONE: "Đã học thử", REGISTERED: "Đã đăng ký", POSTPONED: "Tạm hoãn", DROPPED: "Ngừng theo dõi",
};
export const STATUS_CLS: Record<LeadStatusKey, string> = {
  NEW: "bg-slate-100 text-slate-700", UNREACHABLE: "bg-rose-50 text-rose-700", CONSULTED: "bg-sky-50 text-sky-700",
  TRIAL_BOOKED: "bg-violet-50 text-violet-700", TRIAL_DONE: "bg-indigo-50 text-indigo-700", REGISTERED: "bg-emerald-50 text-emerald-700",
  POSTPONED: "bg-amber-50 text-amber-700", DROPPED: "bg-slate-100 text-slate-400",
};

export const SOURCES = ["Website", "Facebook", "Zalo", "Điện thoại", "Giới thiệu", "Trực tiếp", "Khác"] as const;
export const SALE_OWN_SOURCE = "Sale tự tìm";
export const CHANNELS = ["Điện thoại", "Zalo", "Facebook", "Trực tiếp", "Khác"] as const;
export const GENDERS = ["Nam", "Nữ", "Khác", "Không muốn cung cấp"] as const;
export const RELATIONS = ["Cha", "Mẹ", "Người giám hộ", "Khác"] as const;
