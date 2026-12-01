import { Tabs } from "@/components/accounting/ui";

const ITEMS = [
  { key: "ds", href: "/tuyen-sinh", label: "Data đăng ký" },
  { key: "dc", href: "/tuyen-sinh/da-chot", label: "Học viên đã chốt" },
  { key: "ss", href: "/tuyen-sinh/si-so", label: "Bảng sĩ số" },
  { key: "kh", href: "/tuyen-sinh/khoa-hoc", label: "Khóa học & lớp" },
  { key: "ls", href: "/tuyen-sinh/lich-su", label: "Đợt nhập & chia data" },
];
export function TsTabs({ active, manage }: { active: "ds" | "dc" | "ss" | "kh" | "ls"; manage?: boolean }) {
  return <Tabs items={ITEMS.filter((i) => i.key !== "ls" || manage !== false).map((i) => ({ href: i.href, label: i.label, active: i.key === active }))} />;
}
