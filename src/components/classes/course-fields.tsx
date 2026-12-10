import { Field, Grid } from "@/components/ui/modal";
import { MoneyInput } from "@/components/ui/money-input";

type CourseValue = {
  programId: string; code: string; name: string; level: string | null; target: string | null; description: string | null;
  sessionsMin: number | null; sessionsMax: number | null; sessionsPerWeek: string | null; durationText: string | null;
  sessionHours: unknown; listedPrice: number; priceUnit: string; classSizeMin: number | null; classSizeMax: number | null;
};

export function CourseFields({ programs, c }: { programs: { id: string; name: string }[]; c?: CourseValue }) {
  return (
    <>
      <Grid cols={3}>
        <Field label="Chương trình">
          <select name="programId" defaultValue={c?.programId ?? programs[0]?.id} className="input">
            {programs.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </Field>
        <Field label="Mã khóa" hint={c ? "Không đổi được mã" : "Để trống: tự tạo dạng HSK-05"}>
          <input name="code" defaultValue={c?.code} disabled={!!c} maxLength={20} placeholder="Tự tạo" className="input uppercase" />
        </Field>
        <Field label="Tên khóa"><input name="name" defaultValue={c?.name} required maxLength={100} className="input" /></Field>
      </Grid>
      <Grid>
        <Field label="Trình độ / đối tượng"><input name="level" defaultValue={c?.level ?? ""} maxLength={60} className="input" placeholder="VD: THCS–THPT" /></Field>
        <Field label="Mục tiêu đầu ra"><input name="target" defaultValue={c?.target ?? ""} maxLength={60} className="input" placeholder="VD: Band 5.0–5.5" /></Field>
      </Grid>
      <Field label="Mô tả"><input name="description" defaultValue={c?.description ?? ""} maxLength={200} className="input" /></Field>
      <Grid cols={3}>
        <Field label="Học phí niêm yết (đ)"><MoneyInput name="listedPrice" defaultValue={c?.listedPrice} required label="Học phí" /></Field>
        <Field label="Tính theo">
          <select name="priceUnit" defaultValue={c?.priceUnit ?? "COURSE"} className="input">
            <option value="COURSE">Trọn khóa</option><option value="SESSION">Theo buổi (1-1)</option>
          </select>
        </Field>
        <Field label="Số giờ mỗi buổi" hint="Từ 0,5 đến 12 giờ"><input name="sessionHours" type="number" step={0.5} min={0.5} max={12} maxLength={4} defaultValue={c?.sessionHours ? String(c.sessionHours) : ""} className="input" placeholder="1.5" /></Field>
      </Grid>
      <Grid cols={3}>
        <Field label="Số buổi từ"><input name="sessionsMin" type="number" min={1} max={300} defaultValue={c?.sessionsMin ?? ""} className="input" /></Field>
        <Field label="đến"><input name="sessionsMax" type="number" min={1} max={300} defaultValue={c?.sessionsMax ?? ""} className="input" /></Field>
        <Field label="Buổi / tuần"><input name="sessionsPerWeek" defaultValue={c?.sessionsPerWeek ?? ""} maxLength={10} className="input" placeholder="2–3" /></Field>
      </Grid>
      <Grid cols={3}>
        <Field label="Thời lượng"><input name="durationText" defaultValue={c?.durationText ?? ""} maxLength={30} className="input" placeholder="~3 tháng" /></Field>
        <Field label="Sĩ số từ"><input name="classSizeMin" type="number" min={1} max={200} defaultValue={c?.classSizeMin ?? ""} className="input" /></Field>
        <Field label="đến"><input name="classSizeMax" type="number" min={1} max={200} defaultValue={c?.classSizeMax ?? ""} className="input" /></Field>
      </Grid>
    </>
  );
}
