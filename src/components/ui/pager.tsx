import Link from "next/link";

export const PAGE_SIZE = 50;

/** Chia trang cho danh sách dài. Giữ nguyên các tham số lọc trên URL, chỉ đổi `key` (mặc định `p`). */
export function Pager({ path, sp, page, total, size = PAGE_SIZE, unit = "học viên", k = "p" }: {
  path: string; sp: Record<string, string | undefined>; page: number; total: number; size?: number; unit?: string; k?: string;
}) {
  const pages = Math.max(1, Math.ceil(total / size));
  if (total <= size) return null;
  const href = (p: number) => {
    const u = new URLSearchParams();
    for (const [key, v] of Object.entries({ ...sp, [k]: p > 1 ? String(p) : undefined })) if (v) u.set(key, v);
    const s = u.toString();
    return s ? `${path}?${s}` : path;
  };
  const from = (page - 1) * size + 1, to = Math.min(total, page * size);
  // Hiện tối đa 5 số trang quanh trang đang xem.
  const nums: number[] = [];
  for (let i = Math.max(1, page - 2); i <= Math.min(pages, page + 2); i++) nums.push(i);
  return (
    <nav className="mt-3 flex flex-wrap items-center justify-center gap-1.5 text-sm print:hidden" aria-label="Chia trang">
      <span className="mr-2 text-slate-500">{from}–{to} / {total} {unit}</span>
      {page > 1 ? <Link className="btn !px-2.5 !py-1" href={href(page - 1)}>‹ Trước</Link> : <span className="btn !px-2.5 !py-1 opacity-40">‹ Trước</span>}
      {nums[0] > 1 && <><Link className="btn !px-2.5 !py-1" href={href(1)}>1</Link>{nums[0] > 2 && <span>…</span>}</>}
      {nums.map((n) => n === page
        ? <span key={n} className="btn btn-primary !px-2.5 !py-1" aria-current="page">{n}</span>
        : <Link key={n} className="btn !px-2.5 !py-1" href={href(n)}>{n}</Link>)}
      {nums[nums.length - 1] < pages && <>{nums[nums.length - 1] < pages - 1 && <span>…</span>}<Link className="btn !px-2.5 !py-1" href={href(pages)}>{pages}</Link></>}
      {page < pages ? <Link className="btn !px-2.5 !py-1" href={href(page + 1)}>Sau ›</Link> : <span className="btn !px-2.5 !py-1 opacity-40">Sau ›</span>}
    </nav>
  );
}

/** Đọc số trang từ URL (≥ 1). */
export const pageOf = (v: string | undefined) => Math.max(1, Math.floor(Number(v)) || 1);
