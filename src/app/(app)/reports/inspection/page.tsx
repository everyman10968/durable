import { requireLevel } from '@/lib/supabase/server';
import { ReportShell, Sel, Signatures, num, rt } from '@/components/report';
import { loadOrg, sum } from '@/lib/reports';
import { INSPECT_RESULT, fmtDate, fmtInt, fmtMoney } from '@/lib/format';
import { fetchAll } from '@/lib/data';
import { sp1 } from '@/components/ui';

type Item = {
  result: string; note: string | null;
  art_assets: { register_no: number; asset_code: string | null; acquired_on: string | null; price: number | null; art_asset_types: { name: string } | null; art_departments: { name: string } | null };
};
type Member = { name: string; position?: string; role?: string };

export default async function InspectionReport({ searchParams }: PageProps<'/reports/inspection'>) {
  const sp = await searchParams;
  const { supabase } = await requireLevel(1);
  const { data: rounds } = await supabase.from('art_inspection_rounds').select('*').order('fiscal_year', { ascending: false });
  const roundId = Number(sp1(sp, 'round')) || rounds?.[0]?.id || null;
  const round = rounds?.find((r) => r.id === roundId);
  const org = await loadOrg();
  const filters = <Sel name="round" label="รอบตรวจสอบ" value={roundId} all={null} options={(rounds ?? []).map((r) => ({ value: r.id, label: `ปีงบประมาณ ${r.fiscal_year}` }))} />;
  if (!round) return <ReportShell org={org} title="รายงานผลการตรวจสอบพัสดุประจำปี" file="ผลตรวจสอบพัสดุ" filters={filters}><p className="text-center text-slate-400">ยังไม่มีรอบตรวจสอบ — สร้างได้ที่เมนู ตรวจสอบประจำปี</p></ReportShell>;

  const [items, { count: total }] = await Promise.all([
    fetchAll<Item>(() => supabase.from('art_inspection_items')
      .select('result, note, art_assets!inner(register_no, asset_code, acquired_on, price, art_asset_types(name), art_departments(name))')
      .eq('round_id', round.id).order('id') as never),
    supabase.from('art_assets').select('id', { count: 'exact', head: true }).not('status', 'in', '(disposed,transferred_out)'),
  ]);
  const by = (k: string) => items.filter((i) => i.result === k);
  const problems = items.filter((i) => i.result !== 'normal').sort((a, b) => a.result.localeCompare(b.result) || (a.art_assets.asset_code ?? '').localeCompare(b.art_assets.asset_code ?? '', 'th', { numeric: true }));
  const committee = (round.committee ?? []) as Member[];

  return (
    <ReportShell org={org} title={`รายงานผลการตรวจสอบพัสดุประจำปีงบประมาณ ${round.fiscal_year}`}
      sub={`ตามคำสั่งที่ ${round.order_no ?? '....'} ลงวันที่ ${fmtDate(round.order_date)} · ตรวจสอบพัสดุคงเหลือ ณ วันที่ 30 กันยายน ${round.fiscal_year}`}
      file={`ผลตรวจสอบพัสดุ_${round.fiscal_year}`} filters={filters}>
      <p className="mb-3 text-sm leading-7">
        เรียน {org?.director_position || 'หัวหน้าหน่วยงาน'}<br />
        ตามที่ได้มีคำสั่งแต่งตั้งคณะกรรมการตรวจสอบพัสดุประจำปี คณะกรรมการได้ดำเนินการตรวจสอบการรับจ่ายพัสดุงวดตั้งแต่วันที่ 1 ตุลาคม {round.fiscal_year - 1} ถึงวันที่ 30 กันยายน {round.fiscal_year} และตรวจนับพัสดุประเภทครุภัณฑ์ที่คงเหลืออยู่ ณ วันสิ้นงวด แล้ว ผลการตรวจสอบปรากฏดังนี้
      </p>
      <table className={`${rt} mb-5 max-w-2xl`}>
        <thead><tr><th>ผลการตรวจสอบ</th><th>จำนวน (รายการ)</th><th>ราคาทุน (บาท)</th></tr></thead>
        <tbody>
          {Object.entries(INSPECT_RESULT).map(([k, l]) => (
            <tr key={k}><td>{l}</td><td className={num}>{fmtInt(by(k).length)}</td><td className={num}>{fmtMoney(sum(by(k), (i) => i.art_assets.price))}</td></tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="font-semibold"><td>รวมที่ตรวจ</td><td className={num}>{fmtInt(items.length)}</td><td className={num}>{fmtMoney(sum(items, (i) => i.art_assets.price))}</td></tr>
          <tr><td>ครุภัณฑ์คงเหลือตามทะเบียน / ยังไม่ได้ตรวจ</td><td className={num}>{fmtInt(total ?? 0)} / {fmtInt(Math.max(0, (total ?? 0) - items.length))}</td><td></td></tr>
        </tfoot>
      </table>

      <h2 className="mb-1 text-sm font-semibold">รายละเอียดพัสดุที่ชำรุด เสื่อมสภาพ ไม่จำเป็นต้องใช้ หรือสูญไป</h2>
      <table className={rt}>
        <thead><tr><th>ลำดับ</th><th>หมายเลขครุภัณฑ์</th><th>รายการ</th><th>ฝ่าย/งาน</th><th>วันที่ได้มา</th><th>ราคาทุน</th><th>ผลการตรวจ</th><th>หมายเหตุ</th></tr></thead>
        <tbody>
          {problems.map((i, n) => (
            <tr key={n}>
              <td className="text-center">{n + 1}</td><td className="whitespace-nowrap">{i.art_assets.asset_code}</td>
              <td>{i.art_assets.art_asset_types?.name}</td><td>{i.art_assets.art_departments?.name}</td><td className="whitespace-nowrap">{fmtDate(i.art_assets.acquired_on)}</td>
              <td className={num}>{fmtMoney(i.art_assets.price)}</td><td>{INSPECT_RESULT[i.result]}</td><td>{i.note}</td>
            </tr>
          ))}
          {problems.length === 0 && <tr><td colSpan={8} className="text-center text-slate-400">ไม่มี</td></tr>}
        </tbody>
      </table>
      <p className="mt-3 text-sm">จึงเรียนมาเพื่อโปรดทราบ และพิจารณาแต่งตั้งคณะกรรมการสอบหาข้อเท็จจริงตามระเบียบฯ ข้อ 214 ต่อไป</p>
      <Signatures people={(committee.length ? committee : [{ name: '', role: 'ประธานกรรมการ' }, { name: '', role: 'กรรมการ' }, { name: '', role: 'กรรมการ' }])
        .map((m) => ({ label: m.role || 'กรรมการ', name: m.name, position: m.position }))} />
    </ReportShell>
  );
}
