import { requireLevel } from '@/lib/supabase/server';
import { ReportShell, Sel, Signatures, fyOptions, num, rt } from '@/components/report';
import { groupBy, loadOrg, sum } from '@/lib/reports';
import { fmtDate, fmtInt, fmtMoney } from '@/lib/format';
import { fetchAll, fiscalYear } from '@/lib/data';
import { sp1 } from '@/components/ui';

type Row = {
  asset_id: number; register_no: number; asset_code: string | null; type_name: string | null; category_name: string;
  department_name: string | null; acquired_on: string; price: number; useful_life: number; annual_rate: number;
  depreciation_this_year: number; accumulated: number; book_value: number;
};

export default async function DepreciationReport({ searchParams }: PageProps<'/reports/depreciation'>) {
  const sp = await searchParams;
  const { supabase } = await requireLevel(1);
  const curFy = fiscalYear();
  // ค่าเริ่มต้น: ปีงบที่ปิดล่าสุด ถ้ายังไม่สิ้นปีงบปัจจุบัน
  const fy = Number(sp1(sp, 'fy')) || curFy - 1;
  const detail = sp1(sp, 'detail') !== '0';
  const building = sp1(sp, 'kind') === 'building';
  const what = building ? 'อาคารและสิ่งปลูกสร้าง' : 'ครุภัณฑ์';
  const org = await loadOrg();
  let rows: Row[] = [];
  let loadError: string | null = null;
  try {
    rows = await fetchAll<Row>(() => supabase.rpc('art_depreciation_report', { p_fy: fy }).select('*').eq('is_building', building).order('category_name').order('register_no'));
  } catch (e) {
    loadError = (e as Error).message;
  }
  const groups = [...groupBy(rows, (r) => r.category_name).entries()];
  const T = (list: Row[]) => ({
    price: sum(list, (r) => r.price), dep: sum(list, (r) => r.depreciation_this_year),
    acc: sum(list, (r) => r.accumulated), bv: sum(list, (r) => r.book_value),
  });
  const all = T(rows);

  return (
    <ReportShell org={org} title={`รายงานค่าเสื่อมราคา${what} ประจำปีงบประมาณ ${fy}`} sub={`ณ วันที่ 30 กันยายน ${fy} · วิธีเส้นตรง คิดตามจำนวนวัน`} file={`ค่าเสื่อมราคา${building ? 'อาคาร' : ''}_${fy}`} landscape
      filters={<>
        <Sel name="fy" label="ปีงบประมาณ" value={fy} all={null} options={fyOptions(curFy, 20)} />
        <Sel name="kind" label="ประเภท" value={building ? 'building' : 'equipment'} all={null} options={[{ value: 'equipment', label: 'ครุภัณฑ์' }, { value: 'building', label: 'อาคารและสิ่งปลูกสร้าง' }]} />
        <Sel name="detail" label="รูปแบบ" value={detail ? '1' : '0'} all={null} options={[{ value: '1', label: 'แสดงรายการ' }, { value: '0', label: 'สรุปตามหมวด' }]} />
      </>}>
      {loadError && <p className="mb-3 rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700">คำนวณค่าเสื่อมไม่ได้: {loadError} (ตรวจว่ารัน migration 20261213001000_buildings.sql แล้ว)</p>}
      <table className={rt}>
        <thead>
          <tr>
            {detail ? <><th>{building ? 'เลขทะเบียน' : 'หมายเลขครุภัณฑ์'}</th><th>รายการ</th><th>วันที่ได้มา</th></> : <><th>หมวด</th><th>จำนวน</th></>}
            <th>ราคาทุน</th>{detail && <><th>อายุ (ปี)</th><th>อัตรา %</th></>}<th>ค่าเสื่อมปีนี้</th><th>ค่าเสื่อมสะสม</th><th>มูลค่าสุทธิ</th>
          </tr>
        </thead>
        <tbody>
          {groups.map(([cat, list]) => {
            const t = T(list);
            return detail ? (
              <Group key={cat} cat={cat} list={list} t={t} />
            ) : (
              <tr key={cat}><td>{cat}</td><td className={num}>{fmtInt(list.length)}</td><td className={num}>{fmtMoney(t.price)}</td><td className={num}>{fmtMoney(t.dep)}</td><td className={num}>{fmtMoney(t.acc)}</td><td className={num}>{fmtMoney(t.bv)}</td></tr>
            );
          })}
        </tbody>
        <tfoot>
          <tr className="font-semibold">
            <td colSpan={detail ? 3 : 1} className="text-right">รวมทั้งสิ้น {fmtInt(rows.length)} รายการ</td>
            {!detail && <td className={num}>{fmtInt(rows.length)}</td>}
            <td className={num}>{fmtMoney(all.price)}</td>{detail && <td colSpan={2}></td>}
            <td className={num}>{fmtMoney(all.dep)}</td><td className={num}>{fmtMoney(all.acc)}</td><td className={num}>{fmtMoney(all.bv)}</td>
          </tr>
        </tfoot>
      </table>
      <p className="mt-2 text-xs text-slate-500">ไม่รวมครุภัณฑ์ต่ำกว่าเกณฑ์ หมวดที่ไม่คิดค่าเสื่อม และรายการที่ไม่มีราคาหรือวันที่ได้มา · อายุการใช้งานตามที่ตั้งไว้ในหมวดครุภัณฑ์</p>
      <Signatures people={[
        { label: 'ผู้จัดทำ', name: org?.supply_officer, position: org?.supply_officer_position },
        { label: 'ผู้ตรวจสอบ', name: org?.supply_head, position: org?.supply_head_position },
      ]} />
    </ReportShell>
  );

  function Group({ cat, list, t }: { cat: string; list: Row[]; t: ReturnType<typeof T> }) {
    return (
      <>
        <tr><td colSpan={9} className="bg-teal-50/60 font-semibold">หมวด{cat} ({fmtInt(list.length)} รายการ)</td></tr>
        {list.map((r) => (
          <tr key={r.asset_id}>
            <td className="whitespace-nowrap">{r.asset_code}</td><td>{r.type_name}</td>
            <td className="whitespace-nowrap">{fmtDate(r.acquired_on)}</td><td className={num}>{fmtMoney(r.price)}</td>
            <td className={num}>{Number(r.useful_life)}</td><td className={num}>{Number(r.annual_rate)}</td>
            <td className={num}>{fmtMoney(r.depreciation_this_year)}</td><td className={num}>{fmtMoney(r.accumulated)}</td><td className={num}>{fmtMoney(r.book_value)}</td>
          </tr>
        ))}
        <tr className="font-medium"><td colSpan={3} className="text-right">รวมหมวด{cat}</td><td className={num}>{fmtMoney(t.price)}</td><td colSpan={2}></td>
          <td className={num}>{fmtMoney(t.dep)}</td><td className={num}>{fmtMoney(t.acc)}</td><td className={num}>{fmtMoney(t.bv)}</td></tr>
      </>
    );
  }
}
