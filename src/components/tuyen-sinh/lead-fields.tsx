"use client";

import { useState } from "react";
import { MoneyInput } from "@/components/ui/money-input";
import { NameInput } from "@/components/ui/name-input";
import { Field, Grid } from "@/components/ui/modal";
import { GENDERS, RELATIONS } from "@/lib/leads/constants";

export type LeadValue = { studentName?: string; birthDate?: string | null; gender?: string | null; school?: string | null; address?: string | null; studentPhone?: string | null; parentName?: string | null; parentRelation?: string | null; parentPhone?: string | null; interestText?: string | null; note?: string | null };

/** Ô nhập thông tin học sinh + phụ huynh (dùng cho thêm mới và sửa hồ sơ). */
export function LeadFields({ v, withBirth }: { v?: LeadValue; withBirth?: boolean }) {
  return (
    <>
      <Grid>
        <Field label="Họ tên học sinh"><NameInput name="studentName" label="Họ tên học sinh" defaultValue={v?.studentName} required /></Field>
        <Field label="SĐT học sinh"><input name="studentPhone" defaultValue={v?.studentPhone ?? ""} inputMode="tel" className="input" /></Field>
      </Grid>
      <Grid>
        <Field label="Họ tên phụ huynh"><NameInput name="parentName" label="Họ tên phụ huynh" defaultValue={v?.parentName ?? ""} /></Field>
        <Field label="SĐT phụ huynh"><input name="parentPhone" defaultValue={v?.parentPhone ?? ""} inputMode="tel" className="input" /></Field>
      </Grid>
      <Grid cols={3}>
        <Field label="Quan hệ"><select name="parentRelation" defaultValue={v?.parentRelation ?? ""} className="input"><option value="">—</option>{RELATIONS.map((r) => <option key={r}>{r}</option>)}</select></Field>
        <Field label="Giới tính"><select name="gender" defaultValue={v?.gender ?? ""} className="input"><option value="">—</option>{GENDERS.map((r) => <option key={r}>{r}</option>)}</select></Field>
        {withBirth && <Field label="Ngày sinh"><input type="date" name="birthDate" defaultValue={v?.birthDate ?? ""} className="input" /></Field>}
      </Grid>
      <Grid>
        <Field label="Trường đang học"><input name="school" defaultValue={v?.school ?? ""} className="input" /></Field>
        <Field label="Địa chỉ"><input name="address" defaultValue={v?.address ?? ""} className="input" /></Field>
      </Grid>
      <Field label="Khóa quan tâm (khách điền)"><input name="interestText" defaultValue={v?.interestText ?? ""} className="input" /></Field>
    </>
  );
}

type CourseOpt = { id: string; code: string; name: string; listedPrice: number };

/** Chọn khóa học cho học viên + học phí chốt (tự điền theo giá khóa, có thể sửa khi giảm giá). */
export function CourseFields({ courses }: { courses: CourseOpt[] }) {
  const [id, setId] = useState("");
  const price = courses.find((c) => c.id === id)?.listedPrice;
  return (
    <>
      <Grid>
        <Field label="Khóa học chốt"><select name="courseId" required value={id} onChange={(e) => setId(e.target.value)} className="input"><option value="" disabled>— chọn khóa —</option>{courses.map((c) => <option key={c.id} value={c.id}>{c.code === c.name ? c.name : `${c.code} · ${c.name}`}</option>)}</select></Field>
        <Field label="Học phí chốt (đ)" hint="Tự điền theo giá khóa, sửa nếu có ưu đãi"><MoneyInput key={id} name="fee" defaultValue={price} required label="Học phí" /></Field>
      </Grid>
      <Grid>
        <Field label="Giờ học mong muốn"><input name="preferredTime" placeholder="VD: tối 2-4-6" className="input" /></Field>
        <Field label="Ghi chú cho admin xếp lớp"><input name="note" className="input" /></Field>
      </Grid>
      <label className="flex items-center gap-2 text-sm text-slate-600"><input type="checkbox" name="confirmFee" className="h-4 w-4 accent-brand-500" />Học phí đúng (khi 0đ hoặc cao bất thường so với giá khóa)</label>
    </>
  );
}
