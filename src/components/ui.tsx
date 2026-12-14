import Link from 'next/link';

export function PageHeader({ title, sub, children }: { title: string; sub?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end gap-3">
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold">{title}</h1>
        {sub && <p className="mt-0.5 text-sm text-slate-500">{sub}</p>}
      </div>
      {children && <div className="ml-auto flex flex-wrap gap-2 print:hidden">{children}</div>}
    </div>
  );
}

export function Flash({ sp }: { sp: Record<string, string | string[] | undefined> }) {
  const err = typeof sp.error === 'string' ? sp.error : null;
  const ok = sp.saved ? 'บันทึกเรียบร้อย' : sp.deleted ? 'ลบเรียบร้อย' : typeof sp.ok === 'string' ? sp.ok : null;
  if (err) return <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">{err}</div>;
  if (ok) return <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-700">{ok}</div>;
  return null;
}

export function Pager({ page, pages, href }: { page: number; pages: number; href: (p: number) => string }) {
  if (pages <= 1) return null;
  return (
    <div className="mt-4 flex items-center justify-center gap-2 text-sm print:hidden">
      {page > 1 && <Link className="btn-secondary" href={href(page - 1)}>‹ ก่อนหน้า</Link>}
      <span className="text-slate-500">หน้า {page} / {pages}</span>
      {page < pages && <Link className="btn-secondary" href={href(page + 1)}>ถัดไป ›</Link>}
    </div>
  );
}

export function Empty({ cols, text = 'ไม่พบข้อมูล' }: { cols: number; text?: string }) {
  return (
    <tr>
      <td colSpan={cols} className="px-3 py-10 text-center text-slate-400">{text}</td>
    </tr>
  );
}

export const th = 'px-3 py-2.5 text-left font-medium';
export const td = 'px-3 py-2';
export const thead = 'border-b border-slate-200 bg-slate-50 text-slate-600';
export const tr = 'border-t border-slate-100 hover:bg-teal-50/40';

export const sp1 = (sp: Record<string, string | string[] | undefined>, k: string) =>
  typeof sp[k] === 'string' ? (sp[k] as string) : '';
