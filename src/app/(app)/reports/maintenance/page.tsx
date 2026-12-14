import { requireLevel } from '@/lib/supabase/server';
import { ReportShell, Sel, fyOptions, num, rt } from '@/components/report';
import { groupBy, loadOrg, sum } from '@/lib/reports';
import { MAINT_KIND, MAINT_STATUS, fmtDate, fmtInt, fmtMoney } from '@/lib/format';
import { fetchAll, fiscalRange, fiscalYear } from '@/lib/data';
import { sp1 } from '@/components/ui';

type Row = {
  id: number; kind: string; status: string; reported_on: string | null; symptom: string | null; action_taken: string | null; cost: number | null; technician: string | null;
  art_vendors: { name: string } | null;
  art_assets: { register_no: number; asset_code: string | null; art_asset_types: { name: string } | null; art_departments: { name: string } | null };
};

export default async function MaintenanceReport({ searchParams }: PageProps<'/reports/maintenance'>) {
  const sp = await searchParams;
  const { supabase } = await requireLevel(1);
  const curFy = fiscalYear();
  const fy = Number(sp1(sp, 'fy')) || null;
  const by = sp1(sp, 'by') === 'department' ? 'department' : 'asset';
  const [org, rows] = await Promise.all([
    loadOrg(),
    fetchAll<Row>(() => {
      let q = supabase.from('art_maintenance_records')
        .select('id, kind, status, reported_on, symptom, action_taken, cost, technician, art_vendors(name), art_assets!inner(register_no, asset_code, art_asset_types(name), art_departments(name))');
      if (fy) { const r = fiscalRange(fy); q = q.gte('reported_on', r.from).lte('reported_on', r.to); }
      return q.order('reported_on').order('id') as never;
    }),
  ]);
  const key = (r: Row) => by === 'asset' ? `${r.art_assets.asset_code ?? ''} ${r.art_assets.art_asset_types?.name ?? ''}` : r.art_assets.art_departments?.name ?? '(ไม่ระบุ)';
  const groups = [...groupBy(rows, key).entries()].sort((a, b) => sum(b[1], (r) => r.cost) - sum(a[1], (r) => r.cost));

  return (
    <ReportShell org={org} title={`รายงานการซ่อมบำรุงครุภัณฑ์${fy ? ` ประจำปีงบประมาณ ${fy}` : ''}`} sub={`${fmtInt(rows.length)} ครั้ง ค่าใช้จ่ายรวม ${fmtMoney(sum(rows, (r) => r.cost))} บาท`} file={`การซ่อมบำรุง${fy ?? ''}`} landscape
      filters={<>
        <Sel name="fy" label="ปีงบประมาณ" value={fy} all="ทุกปี" options={fyOptions(curFy, 20)} />
        <Sel name="by" label="สรุปตาม" value={by} all={null} options={[{ value: 'asset', label: 'รายครุภัณฑ์' }, { value: 'department', label: 'ฝ่าย/งาน' }]} />
      </>}>
      <h2 className="mb-1 text-sm font-semibold">สรุป{by === 'asset' ? 'รายครุภัณฑ์' : 'ตามฝ่าย/งาน'} (เรียงตามค่าใช้จ่าย)</h2>
      <table className={`${rt} mb-6`}>
        <thead><tr><th>ลำดับ</th><th>{by === 'asset' ? 'ครุภัณฑ์' : 'ฝ่าย/งาน'}</th><th>จำนวนครั้ง</th><th>ค่าใช้จ่ายรวม</th></tr></thead>
        <tbody>{groups.map(([k, l], i) => <tr key={k}><td className="text-center">{i + 1}</td><td>{k}</td><td className={num}>{fmtInt(l.length)}</td><td className={num}>{fmtMoney(sum(l, (r) => r.cost))}</td></tr>)}</tbody>
      </table>
      <h2 className="mb-1 text-sm font-semibold">รายละเอียด</h2>
      <table className={rt}>
        <thead><tr><th>วันที่</th><th>รายการ</th><th>ฝ่าย/งาน</th><th>ประเภท</th><th>อาการ/การแก้ไข</th><th>ผู้ซ่อม</th><th>สถานะ</th><th>ค่าใช้จ่าย</th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td className="whitespace-nowrap">{fmtDate(r.reported_on)}</td><td>{r.art_assets.art_asset_types?.name}</td>
              <td>{r.art_assets.art_departments?.name}</td><td>{MAINT_KIND[r.kind]}</td><td>{[r.symptom, r.action_taken].filter(Boolean).join(' / ')}</td>
              <td>{r.art_vendors?.name ?? r.technician}</td><td>{MAINT_STATUS[r.status]}</td><td className={num}>{fmtMoney(r.cost)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot><tr className="font-semibold"><td colSpan={7} className="text-right">รวม</td><td className={num}>{fmtMoney(sum(rows, (r) => r.cost))}</td></tr></tfoot>
      </table>
    </ReportShell>
  );
}
