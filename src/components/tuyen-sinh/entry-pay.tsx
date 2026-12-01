import { randomUUID } from "crypto";
import clsx from "clsx";
import { Banknote, History, XCircle } from "lucide-react";
import { ActionForm, ConfirmButton, Field, Grid, ModalButton } from "@/components/ui/modal";
import { PayMethod } from "@/components/classes/client";
import { MoneyInput } from "@/components/ui/money-input";
import { collectEntryPayment, cancelEntryPayment } from "@/lib/actions/entry-pay";
import { fmtDate, todayVN } from "@/lib/dates";
import { money } from "@/lib/money";

export type PayAccount = { id: string; name: string; kind: string };
export type EntryPayInfo = {
  id: string; studentName: string; courseName: string; fee: number; paid: number;
  payments: { id: string; amount: number; method: string; paidAt: string; note: string | null; txnRef: string | null; voided: boolean }[];
};

/** Nút Thu + lịch sử thu của một lượt chốt khóa: học phí và công nợ đi theo học viên từ lúc tuyển sinh. */
export function EntryPay({ e, accounts, canCollect }: { e: EntryPayInfo; accounts: PayAccount[]; canCollect: boolean }) {
  const remain = Math.max(0, e.fee - e.paid);
  const active = e.payments.filter((p) => !p.voided);
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap">
      {canCollect && remain > 0 && (
        <ModalButton variant="bare" className="inline-flex items-center gap-1 rounded-lg bg-brand-50 px-2.5 py-1 text-xs font-semibold text-brand-600 hover:bg-brand-100"
          label="Thu" icon={<Banknote size={14} />} title={`Thu học phí · ${e.studentName}`} subtitle={e.courseName} size="md">
          <ActionForm action={collectEntryPayment.bind(null, e.id)} submitLabel="Lưu lần thu">
            <input type="hidden" name="idempotencyKey" value={randomUUID()} />
            <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-center text-sm">
              <div><div className="text-xs text-slate-500">Học phí chốt</div><b>{money(e.fee)}</b></div>
              <div><div className="text-xs text-slate-500">Đã thu ({active.length} lần)</div><b className="text-emerald-700">{money(e.paid)}</b></div>
              <div><div className="text-xs text-slate-500">Còn lại</div><b className="text-rose-600">{money(remain)}</b></div>
            </div>
            <Field label="Số tiền thu lần này" hint="Thu đủ hoặc thu một phần"><MoneyInput name="amount" defaultValue={remain} required /></Field>
            <PayMethod accounts={accounts} />
            <Grid>
              <Field label="Ngày thu"><input type="date" name="paidAt" defaultValue={todayVN()} required className="input" /></Field>
              <Field label="Mã giao dịch ngân hàng"><input name="txnRef" className="input" placeholder="Không bắt buộc" /></Field>
            </Grid>
            <Field label="Ghi chú"><input name="note" className="input" defaultValue={active.length ? `Đợt ${active.length + 1}` : ""} placeholder="VD: Đợt 1" /></Field>
          </ActionForm>
        </ModalButton>
      )}
      {e.payments.length > 0 && (
        <ModalButton variant="bare" className="rounded-lg p-1 text-slate-500 hover:bg-slate-100" label={<History size={15} />} title={`Lịch sử thu · ${e.studentName}`} subtitle={`${e.courseName} · học phí ${money(e.fee)}`} size="md">
          <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 text-sm">
            {e.payments.map((p, i) => (
              <li key={p.id} className={clsx("flex items-center gap-3 px-3 py-2.5", p.voided && "bg-slate-50 text-slate-400")}>
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-bold">{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <div className={clsx("font-semibold", p.voided && "line-through")}>{money(p.amount)}</div>
                  <div className="text-xs text-slate-500">{fmtDate(p.paidAt)} · {p.method === "CASH" ? "Tiền mặt" : "Chuyển khoản"}{p.txnRef ? ` · ${p.txnRef}` : ""}{p.note ? ` · ${p.note}` : ""}{p.voided ? " · ĐÃ HỦY" : ""}</div>
                </div>
                {canCollect && !p.voided && (
                  <ConfirmButton variant="btn" label="Hủy" icon={<XCircle size={14} />} title="Hủy lần thu này?" confirmLabel="Hủy lần thu"
                    message={<>Lần thu <b>{money(p.amount)}</b> ngày {fmtDate(p.paidAt)} sẽ bị hủy, phiếu thu trong sổ quỹ / ngân hàng cũng bị hủy.</>} action={cancelEntryPayment.bind(null, p.id)} />
                )}
              </li>
            ))}
          </ul>
        </ModalButton>
      )}
    </span>
  );
}
