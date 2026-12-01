"use client";

import { Plus } from "lucide-react";
import { ActionForm, Field, ModalButton } from "@/components/ui/modal";
import { addOwnWaiting } from "@/lib/actions/leads";
import { CourseFields, LeadFields } from "./lead-fields";

/** Sale (hoặc admin thay mặt sale) tự thêm học viên của mình vào danh sách chờ lớp. */
export function OwnWaitingButton({ courses, sales }: { courses: { id: string; code: string; name: string; listedPrice: number }[]; sales?: { id: string; name: string }[] }) {
  return (
    <ModalButton label="Thêm học viên chờ lớp" icon={<Plus size={16} />} title="Thêm học viên vào danh sách chờ lớp" subtitle="Học viên do sale tự tìm, không qua data đăng ký" size="lg">
      <ActionForm action={addOwnWaiting} submitLabel="Thêm vào danh sách chờ">
        {sales && (
          <Field label="Sale phụ trách"><select name="saleId" required defaultValue="" className="input"><option value="" disabled>— chọn sale —</option>{sales.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
        )}
        <LeadFields />
        <CourseFields courses={courses} />
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="force" value="1" /> Vẫn thêm dù SĐT đã có trong hồ sơ khác</label>
      </ActionForm>
    </ModalButton>
  );
}
