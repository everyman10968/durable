import { requireLevel } from '@/lib/supabase/server';
import { ReportShell, Sel, Signatures, fyOptions, num, rt } from '@/components/report';
import { groupBy, loadOrg, sum } from '@/lib/reports';
import { fmtDate, fmtInt, fmtMoney } from '@/lib/format';
import { fetchAll, fiscalYear } from '@/lib/data';
import { sp1 } from '@/components/ui';

type Row = {
  id: number; register_no: number; asset_code: string | null; acquired_on: string; price: number | null; document_no: string | null;
  art_asset_types: { name: string } | null; art_departments: { name: string } | null;
  art_acquisition_methods: { name: string } | null; art_funding_sources: { name: string } | null; art_vendors: { name: string } | null;
};

export default async function AcquisitionsReport({ searchParams }: PageProps<'/reports/acquisitions'>) {
  const sp = await searchParams;
  const { supabase } = await requireLevel(1);
  const curFy = fiscalYear();
  const fy = Number(sp1(sp, 'fy')) || curFy;
  const by = sp1(sp, 'by') === 'fund' ? 'fund' : 'method';
  const y = fy - 543;
  const [org, rows] = await Promise.all([
    loadOrg(),
    fetchAll<Row>(() => supabase.from('art_assets')
      .select('id, register_no, asset_code, acquired_on, price, document_no, art_asset_types(name), art_departments(name), art_acquisition_methods(name), art_funding_sources(name), art_vendors(name)')
      .eq('is_building', false)
      .gte('acquired_on', `${y - 1}-10-01`).lte('acquired_on', `${y}-09-30`).order('acquired_on').order('register_no') as never),
  ]);
  const key = (r: Row) => (by === 'method' ? r.art_acquisition_methods?.name : r.art_funding_sources?.name) ?? '(ไม่ระบุ)';
  const groups = [...groupBy(rows, key).entries()];

  return (
    <ReportShell org={org} title={`รายงานครุภัณฑ์ที่ได้มา ประจำปีงบประมาณ ${fy}`} sub={`1 ตุลาคม ${fy - 1} – 30 กันยายน ${fy} · ${fmtInt(rows.length)} รายการ มูลค่า ${fmtMoney(sum(rows, (r) => r.price))} บาท`} file={`ครุภัณฑ์ที่ได้มา_${fy}`} landscape
      filters={<>
        <Sel name="fy" label="ปีงบประมาณ" value={fy} all={null} options={fyOptions(curFy, 20)} />
        <Sel name="by" label="จัดกลุ่มตาม" value={by} all={null} options={[{ value: 'method', label: 'วิธีได้มา' }, { value: 'fund', label: 'แหล่งเงิน' }]} />
      </>}>
      <h2 className="mb-1 text-sm font-semibold">สรุปตาม{by === 'method' ? 'วิธีได้มา' : 'แหล่งเงิน'}</h2>
      <table className={`${rt} mb-6 max-w-xl`}>
        <thead><tr><th>{by === 'method' ? 'วิธีได้มา' : 'แหล่งเงิน'}</th><th>จำนวน</th><th>มูลค่า (บาท)</th></tr></thead>
        <tbody>{groups.map(([k, l]) => <tr key={k}><td>{k}</td><td className={num}>{fmtInt(l.length)}</td><td className={num}>{fmtMoney(sum(l, (r) => r.price))}</td></tr>)}</tbody>
      </table>
      <table className={rt}>
        <thead><tr><th>ลำดับ</th><th>วันที่ได้มา</th><th>หมายเลขครุภัณฑ์</th><th>รายการ</th><th>ฝ่าย/งาน</th><th>วิธีได้มา</th><th>แหล่งเงิน</th><th>ผู้ขาย</th><th>เลขที่เอกสาร</th><th>ราคา</th></tr></thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.id}>
              <td className="text-center">{i + 1}</td><td className="whitespace-nowrap">{fmtDate(r.acquired_on)}</td>
              <td className="whitespace-nowrap">{r.asset_code}</td><td>{r.art_asset_types?.name}</td><td>{r.art_departments?.name}</td>
              <td>{r.art_acquisition_methods?.name}</td><td>{r.art_funding_sources?.name}</td><td>{r.art_vendors?.name}</td><td>{r.document_no}</td>
              <td className={num}>{fmtMoney(r.price)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot><tr className="font-semibold"><td colSpan={9} className="text-right">รวม</td><td className={num}>{fmtMoney(sum(rows, (r) => r.price))}</td></tr></tfoot>
      </table>
      <Signatures people={[{ label: 'เจ้าหน้าที่พัสดุ', name: org?.supply_officer, position: org?.supply_officer_position }, { label: 'หัวหน้าเจ้าหน้าที่พัสดุ', name: org?.supply_head, position: org?.supply_head_position }]} />
    </ReportShell>
  );
}
