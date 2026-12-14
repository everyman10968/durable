import Link from 'next/link';
import AdminDelete from '@/components/admin-delete';
import { requireLevel, roleLevel } from '@/lib/supabase/server';
import { Empty, Flash, PageHeader, Pager, sp1, td, th, thead, tr } from '@/components/ui';
import { MAINT_KIND, MAINT_STATUS, fmtDate, fmtInt, fmtMoney } from '@/lib/format';
import { fiscalRange, fiscalYear } from '@/lib/data';

const PAGE = 50;
const OPEN = ['reported', 'assessing', 'in_progress', 'sent_out'];
const STATUS_CLS: Record<string, string> = {
  reported: 'bg-amber-50 text-amber-700', assessing: 'bg-amber-50 text-amber-700', in_progress: 'bg-sky-50 text-sky-700',
  sent_out: 'bg-sky-50 text-sky-700', done: 'bg-emerald-50 text-emerald-700', cannot_repair: 'bg-red-50 text-red-700',
};

export default async function MaintenancePage({ searchParams }: PageProps<'/maintenance'>) {
  const sp = await searchParams;
  const { supabase, profile } = await requireLevel(1);
  const status = sp1(sp, 'status') || 'open';
  const kind = sp1(sp, 'kind');
  const fy = Number(sp1(sp, 'fy')) || null;
  const vendor = Number(sp1(sp, 'vendor')) || null; // ลิงก์จากหน้าตั้งค่าผู้ขาย
  const page = Math.max(1, Number(sp1(sp, 'page')) || 1);

  let q = supabase
    .from('art_maintenance_records')
    .select('id, kind, status, reported_on, completed_on, symptom, action_taken, cost, technician, asset_id, art_assets!inner(register_no, asset_code, art_asset_types(name)), art_vendors(name)', { count: 'exact' });
  if (status === 'open') q = q.in('status', OPEN);
  else if (status !== 'all') q = q.eq('status', status);
  if (kind) q = q.eq('kind', kind);
  if (vendor) q = q.eq('vendor_id', vendor);
  if (fy) {
    const r = fiscalRange(fy);
    q = q.gte('reported_on', r.from).lte('reported_on', r.to);
  }
  const { data, count, error } = await q.order('reported_on', { ascending: false, nullsFirst: false }).order('id', { ascending: false })
    .range((page - 1) * PAGE, page * PAGE - 1);
  const pages = Math.ceil((count ?? 0) / PAGE);
  const curFy = fiscalYear();
  const qs = (p: number) => `/maintenance?${new URLSearchParams({ status, ...(kind ? { kind } : {}), ...(fy ? { fy: String(fy) } : {}), ...(vendor ? { vendor: String(vendor) } : {}), page: String(p) })}`;

  return (
    <div>
      <PageHeader title="ซ่อมบำรุง" sub="แจ้งซ่อม บำรุงรักษา สอบเทียบ และติดตามสถานะ">
        {roleLevel(profile?.role) >= 3 && <Link href="/maintenance/new" className="btn-primary">+ แจ้งซ่อม/บันทึก</Link>}
      </PageHeader>
      <Flash sp={sp} />
      <form className="mb-3 flex flex-wrap gap-2">
        <select name="status" defaultValue={status} className="input w-auto">
          <option value="open">ยังไม่เสร็จ</option>
          <option value="all">ทุกสถานะ</option>
          {Object.entries(MAINT_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <select name="kind" defaultValue={kind} className="input w-auto">
          <option value="">ทุกประเภท</option>
          {Object.entries(MAINT_KIND).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <select name="fy" defaultValue={fy ?? ''} className="input w-auto">
          <option value="">ทุกปีงบ</option>
          {Array.from({ length: 12 }, (_, i) => curFy - i).map((y) => <option key={y} value={y}>ปีงบ {y}</option>)}
        </select>
        <button className="btn-secondary">กรอง</button>
        <span className="ml-auto self-center text-sm text-slate-500">{fmtInt(count ?? 0)} รายการ</span>
      </form>
      {error && <p className="text-red-600">{error.message}</p>}
      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className={thead}>
            <tr><th className={th}>วันที่แจ้ง</th><th className={th}>ครุภัณฑ์</th><th className={th}>ประเภท</th><th className={th}>อาการ/รายการ</th><th className={th}>ผู้ซ่อม</th><th className={`${th} text-right`}>ค่าใช้จ่าย</th><th className={th}>สถานะ</th><th className={th}></th></tr>
          </thead>
          <tbody>
            {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
            {(data ?? []).map((m: any) => (
              <tr key={m.id} className={tr}>
                <td className={`${td} whitespace-nowrap`}>{fmtDate(m.reported_on)}</td>
                <td className={td}>
                  <Link href={`/assets/${m.asset_id}`} className="text-teal-700 hover:underline">{m.art_assets.asset_code ?? '(ไม่มีหมายเลข)'}</Link>{' '}
                  {m.art_assets.art_asset_types?.name}
                </td>
                <td className={td}>{MAINT_KIND[m.kind]}</td>
                <td className={td}>{m.symptom ?? m.action_taken ?? '-'}</td>
                <td className={td}>{m.art_vendors?.name ?? m.technician ?? '-'}</td>
                <td className={`${td} text-right tabular-nums`}>{fmtMoney(m.cost)}</td>
                <td className={td}><span className={`badge ${STATUS_CLS[m.status]}`}>{MAINT_STATUS[m.status]}</span></td>
                <td className={`${td} whitespace-nowrap`}>{roleLevel(profile?.role) >= 3 && <Link href={`/maintenance/${m.id}`} className="text-teal-700 hover:underline">อัปเดต</Link>}{roleLevel(profile?.role) >= 4 && <span className="ml-2"><AdminDelete kind="maintenance" id={m.id} back="/maintenance?status=all" /></span>}</td>
              </tr>
            ))}
            {data?.length === 0 && <Empty cols={8} />}
          </tbody>
        </table>
      </div>
      <Pager page={page} pages={pages} href={qs} />
    </div>
  );
}
