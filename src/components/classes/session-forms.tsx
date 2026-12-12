import { ActionForm, Field, Grid } from "@/components/ui/modal";
import { addSession, cancelSession } from "@/lib/actions/sessions";
import { todayVN } from "@/lib/dates";
import { ReasonInput } from "./reason-input";
import { Time24 } from "@/components/ui/time-24";

const REASONS = ["Giáo viên ốm – sẽ học bù", "Nghỉ lễ", "Phòng học sửa chữa", "Học viên thi học kỳ"];

export function AddSessionForm({ classId, classes, defaultStart = "18:00", defaultEnd = "19:30", date }: {
  classId?: string; classes?: { id: string; code: string; name: string }[]; defaultStart?: string; defaultEnd?: string; date?: string;
}) {
  return (
    <ActionForm action={addSession.bind(null, classId ?? null)} submitLabel="Thêm buổi">
      {!classId && classes && (
        <Field label="Lớp">
          <select name="classId" required defaultValue="" className="input">
            <option value="" disabled>Chọn lớp</option>
            {classes.map((c) => <option key={c.id} value={c.id}>{c.code} · {c.name}</option>)}
          </select>
        </Field>
      )}
      <Field label="Loại buổi">
        <select name="source" className="input" defaultValue="MAKEUP">
          <option value="MAKEUP">Học bù (bù cho buổi đã nghỉ)</option>
          <option value="MANUAL">Buổi thêm (thi thử, ôn tập…)</option>
        </select>
      </Field>
      <Grid cols={3}>
        <Field label="Ngày"><input type="date" name="date" defaultValue={date ?? todayVN()} required className="input" /></Field>
        <Field label="Bắt đầu (24 giờ)"><Time24 name="startTime" defaultValue={defaultStart} label="Bắt đầu" /></Field>
        <Field label="Kết thúc (24 giờ)"><Time24 name="endTime" defaultValue={defaultEnd} label="Kết thúc" /></Field>
      </Grid>
      <Field label="Ghi chú / nội dung"><input name="taughtContent" className="input" placeholder="VD: Học bù buổi 12/11" /></Field>
    </ActionForm>
  );
}

/** Cho nghỉ buổi học, hoặc sửa lý do của buổi đã cho nghỉ (`reason` = lý do hiện tại). */
export function CancelSessionForm({ sessionId, hasAttendance, reason }: { sessionId: string; hasAttendance: boolean; reason?: string | null }) {
  return (
    <ActionForm action={cancelSession.bind(null, sessionId)} submitLabel={reason != null ? "Lưu lý do" : "Cho nghỉ"} danger={reason == null}>
      <Field label="Lý do nghỉ" hint="Bấm một lý do có sẵn (bấm lý do khác để đổi) hoặc tự gõ, tối đa 200 ký tự">
        <ReasonInput name="cancelReason" options={REASONS} defaultValue={reason ?? ""} placeholder="VD: Giáo viên ốm – sẽ học bù" />
      </Field>
      {hasAttendance && (
        <label className="flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">
          <input type="checkbox" name="confirmClear" className="mt-0.5" /> Buổi này đã có điểm danh. Tôi đồng ý xóa điểm danh của buổi này.
        </label>
      )}
    </ActionForm>
  );
}
