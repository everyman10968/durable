import Link from 'next/link';
import ReportToolbar from './report-toolbar';

export type Org = {
  org_name?: string | null; section_name?: string | null; district?: string | null; province?: string | null;
  supply_officer?: string | null; supply_officer_position?: string | null; supply_head?: string | null;
  supply_head_position?: string | null; director?: string | null; director_position?: string | null;
} | null;

/** กรอบรายงาน: หัวหน่วยงาน, ตัวกรอง, ปุ่มพิมพ์/ส่งออก Excel */
export function ReportShell({
  org, title, sub, filters, children, file, landscape,
}: {
  org: Org; title: string; sub?: React.ReactNode; filters?: React.ReactNode; children: React.ReactNode; file: string; landscape?: boolean;
}) {
  return (
    <div className="report">
      {landscape && <style>{'@page { size: A4 landscape; margin: 10mm; }'}</style>}
      <div className="mb-4 flex flex-wrap items-end gap-3 print:hidden">
        <Link href="/reports" className="text-sm text-teal-700 hover:underline">‹ รายงานทั้งหมด</Link>
        <div className="ml-auto"><ReportToolbar file={file} /></div>
      </div>
      {filters && <form className="card mb-4 flex flex-wrap items-end gap-3 p-3 text-sm print:hidden">{filters}<button className="btn-primary">แสดงรายงาน</button></form>}
      <div className="card p-6 print:border-0 print:p-0 print:shadow-none">
        <header className="mb-4 text-center">
          <h1 className="text-lg font-semibold">{title}</h1>
          <p className="text-sm">{[org?.org_name, org?.section_name].filter(Boolean).join(' ')}{org?.province ? ` จังหวัด${org.province}` : ''}</p>
          {sub && <p className="text-sm text-slate-600">{sub}</p>}
        </header>
        {children}
      </div>
    </div>
  );
}

export function Signatures({ people }: { people: { label: string; name?: string | null; position?: string | null }[] }) {
  return (
    <div className="mt-10 grid grid-cols-2 gap-x-10 gap-y-10 text-center text-sm sm:grid-cols-3 print:break-inside-avoid">
      {people.map((p, i) => (
        <div key={i}>
          <div>ลงชื่อ ......................................... {p.label}</div>
          <div className="mt-1">( {p.name?.replace(/^\s*\((.*)\)\s*$/, '$1') || '.........................................'} )</div>
          <div className="text-slate-600">{p.position || 'ตำแหน่ง .........................................'}</div>
        </div>
      ))}
    </div>
  );
}

export const rt = 'w-full border-collapse text-[13px] [&_td]:border [&_td]:border-slate-300 [&_td]:px-1.5 [&_td]:py-1 [&_th]:border [&_th]:border-slate-300 [&_th]:bg-slate-50 [&_th]:px-1.5 [&_th]:py-1.5 [&_th]:font-medium';
export const num = 'text-right tabular-nums whitespace-nowrap';

export function Sel({ name, value, label, options, all = 'ทั้งหมด' }: { name: string; value: string | number | null; label: string; options: { value: string | number; label: string }[]; all?: string | null }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-xs text-slate-500">{label}</span>
      <select name={name} defaultValue={value ?? ''} className="input w-auto min-w-40">
        {all !== null && <option value="">{all}</option>}
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </label>
  );
}

export const fyOptions = (cur: number, n = 15) => Array.from({ length: n }, (_, i) => ({ value: cur - i, label: `ปีงบประมาณ ${cur - i}` }));
