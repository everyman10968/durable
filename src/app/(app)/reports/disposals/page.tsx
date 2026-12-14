import { requireLevel } from '@/lib/supabase/server';
import { ReportShell, Sel, Signatures, fyOptions, num, rt } from '@/components/report';
import { groupBy, loadOrg, sum } from '@/lib/reports';
import { DISPOSAL_METHOD, fmtDate, fmtInt, fmtMoney } from '@/lib/format';
import { fetchAll, fiscalRange, fiscalYear } from '@/lib/data';
import { sp1 } from '@/components/ui';

type Row = {
  id: number; method: string; approved_doc_no: string | null; disposed_on: string | null; proceeds: number | null; recipient: string | null; note: string | null;
  art_assets: { register_no: number; asset_code: string | null; acquired_on: string | null; price: number | null; art_asset_types: { name: string } | null };
};

export default async function DisposalsReport({ searchParams }: PageProps<'/reports/disposals'>) {
  const sp = await searchParams;
  const { supabase } = await requireLevel(1);
  const curFy = fiscalYear();
  const fy = Number(sp1(sp, 'fy')) || curFy;
  const r = fiscalRange(fy);
  const [org, rows] = await Promise.all([
    loadOrg(),
    fetchAll<Row>(() => supabase.from('art_disposals')
      .select('id, method, approved_doc_no, disposed_on, proceeds, recipient, note, art_assets!inner(register_no, asset_code, acquired_on, price, art_asset_types(name))')
      .gte('disposed_on', r.from).lte('disposed_on', r.to).order('disposed_on').order('id') as never),
  ]);
  const groups = [...groupBy(rows, (x) => x.method).entries()];

  return (
    <ReportShell org={org} title={`รายงานการจำหน่ายพัสดุ ประจำปีงบประมาณ ${fy}`} sub={`${fmtInt(rows.length)} รายการ ราคาทุน ${fmtMoney(sum(rows, (x) => x.art_assets.price))} บาท`} file={`การจำหน่าย_${fy}`} landscape
      filters={<Sel name="fy" label="ปีงบประมาณ" value={fy} all={null} options={fyOptions(curFy, 20)} />}>
      <table className={`${rt} mb-5 max-w-2xl`}>
        <thead><tr><th>วิธีจำหน่าย</th><th>จำนวน</th><th>ราคาทุน</th><th>เงินที่ได้รับ</th></tr></thead>
        <tbody>{groups.map(([m, l]) => <tr key={m}><td>{DISPOSAL_METHOD[m]}</td><td className={num}>{fmtInt(l.length)}</td><td className={num}>{fmtMoney(sum(l, (x) => x.art_assets.price))}</td><td className={num}>{fmtMoney(sum(l, (x) => x.proceeds))}</td></tr>)}</tbody>
      </table>
      <table className={rt}>
        <thead><tr><th>ลำดับ</th><th>วันที่จำหน่าย</th><th>หมายเลขครุภัณฑ์</th><th>รายการ</th><th>วันที่ได้มา</th><th>ราคาทุน</th><th>วิธีจำหน่าย</th><th>เลขที่อนุมัติ</th><th>เงินที่ได้รับ</th><th>ผู้ซื้อ/ผู้รับโอน</th></tr></thead>
        <tbody>
          {rows.map((x, i) => (
            <tr key={x.id}>
              <td className="text-center">{i + 1}</td><td className="whitespace-nowrap">{fmtDate(x.disposed_on)}</td>
              <td className="whitespace-nowrap">{x.art_assets.asset_code}</td><td>{x.art_assets.art_asset_types?.name}</td><td className="whitespace-nowrap">{fmtDate(x.art_assets.acquired_on)}</td>
              <td className={num}>{fmtMoney(x.art_assets.price)}</td><td>{DISPOSAL_METHOD[x.method]}</td><td>{x.approved_doc_no}</td><td className={num}>{fmtMoney(x.proceeds)}</td><td>{x.recipient}</td>
            </tr>
          ))}
          {rows.length === 0 && <tr><td colSpan={10} className="text-center text-slate-400">ไม่มีรายการจำหน่ายในปีงบนี้</td></tr>}
        </tbody>
      </table>
      <Signatures people={[{ label: 'เจ้าหน้าที่พัสดุ', name: org?.supply_officer, position: org?.supply_officer_position }, { label: 'หัวหน้าเจ้าหน้าที่พัสดุ', name: org?.supply_head, position: org?.supply_head_position }]} />
    </ReportShell>
  );
}
