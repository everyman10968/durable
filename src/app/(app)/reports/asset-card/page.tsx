import { Fragment } from 'react';
import { requireLevel } from '@/lib/supabase/server';
import { ReportShell, num, rt } from '@/components/report';
import { loadOrg } from '@/lib/reports';
import { MAINT_KIND, STATUS_LABEL, fmtDate, fmtMoney } from '@/lib/format';
import { fiscalYear } from '@/lib/data';
import { sp1 } from '@/components/ui';
import AssetPicker from '@/components/asset-picker';

const DAY = 86400000;

/** ตารางค่าเสื่อมรายปีงบประมาณ (เส้นตรง คิดตามจำนวนวัน) */
function schedule(price: number, life: number, acquired: string, until: number, disposedOn?: string | null) {
  const start = new Date(`${acquired}T00:00:00Z`).getTime();
  const out: { fy: number; dep: number; acc: number; bv: number }[] = [];
  let prev = 0;
  for (let fy = fiscalYear(acquired); fy <= until; fy++) {
    let end = Date.UTC(fy - 543, 8, 30);
    if (disposedOn) end = Math.min(end, new Date(`${disposedOn}T00:00:00Z`).getTime());
    const acc = Math.min(price, (price / life) * Math.max(0, (end - start) / DAY + 1) / 365);
    out.push({ fy, dep: acc - prev, acc, bv: price - acc });
    prev = acc;
    if (acc >= price || (disposedOn && end < Date.UTC(fy - 543, 8, 30))) break;
  }
  return out;
}

export default async function AssetCardReport({ searchParams }: PageProps<'/reports/asset-card'>) {
  const sp = await searchParams;
  const { supabase } = await requireLevel(1);
  const id = Number(sp1(sp, 'id')) || null;
  const org = await loadOrg();

  const picker = (
    <label className="flex min-w-96 flex-col gap-1">
      <span className="text-xs text-slate-500">ครุภัณฑ์</span>
      <AssetPicker name="id" includeDisposed />
    </label>
  );
  if (!id) {
    return <ReportShell org={org} title="ทะเบียนคุมทรัพย์สิน" sub="เลือกครุภัณฑ์ที่ต้องการพิมพ์" file="ทะเบียนคุมทรัพย์สิน" filters={picker}><p className="text-center text-slate-400">ยังไม่ได้เลือกครุภัณฑ์</p></ReportShell>;
  }

  const [{ data: a }, { data: maint }, { data: cat }] = await Promise.all([
    supabase.from('art_asset_register').select('*, art_acquisition_methods(name), art_funding_sources(name), art_vendors(name)').eq('id', id).maybeSingle(),
    supabase.from('art_maintenance_records').select('*').eq('asset_id', id).order('reported_on'),
    supabase.from('art_asset_register').select('category_id').eq('id', id).maybeSingle().then(async (r) =>
      r.data?.category_id ? supabase.from('art_categories').select('*').eq('id', r.data.category_id).maybeSingle() : { data: null }),
  ]);
  if (!a) return <ReportShell org={org} title="ทะเบียนคุมทรัพย์สิน" file="ทะเบียนคุมทรัพย์สิน" filters={picker}><p>ไม่พบครุภัณฑ์</p></ReportShell>;

  const life = Number(cat?.useful_life_years ?? 0);
  const depOk = a.price && a.acquired_on && life > 0 && cat?.is_depreciable && !cat?.is_below_threshold;
  const rows = depOk ? schedule(Number(a.price), life, a.acquired_on, fiscalYear(), a.disposed_on) : [];

  const info: [string, React.ReactNode][] = [
    ['ประเภท/หมวด', a.category_name], ['ชื่อครุภัณฑ์', a.type_name], ['หมายเลขครุภัณฑ์', a.asset_code],
    ['ยี่ห้อ/รุ่น', a.brand_model], ['หมายเลขเครื่อง', a.serial_no], ['ทะเบียนรถ', a.plate_no], ['รายละเอียด', a.name_detail],
    ['วันที่ได้มา', fmtDate(a.acquired_on)], ['ปีงบประมาณ', a.fiscal_year ?? a.acquired_fiscal_year], ['ราคาต่อหน่วย', `${fmtMoney(a.price)} บาท`],
    ['วิธีได้มา', a.art_acquisition_methods?.name ?? a.acquisition_text], ['แหล่งเงิน', a.art_funding_sources?.name],
    ['ผู้ขาย', a.art_vendors?.name], ['เลขที่เอกสาร', a.document_no], ['ฝ่าย/งาน', a.department_name], ['สถานที่ตั้ง', a.location],
    ['ผู้รับผิดชอบ', a.responsible_person], ['สถานะ', STATUS_LABEL[a.status]], ['อายุการใช้งาน', life ? `${life} ปี (อัตรา ${(100 / life).toFixed(2)}%)` : '-'],
    ['วันที่จำหน่าย', fmtDate(a.disposed_on)],
  ];

  return (
    <ReportShell org={org} title="ทะเบียนคุมทรัพย์สิน (ครุภัณฑ์)" sub={`หมายเลขครุภัณฑ์ ${a.asset_code ?? '(ไม่มีหมายเลข)'}`} file={`ทะเบียนคุมทรัพย์สิน_${(a.asset_code ?? a.id).toString().replace(/[\\/]/g, '-')}`} filters={picker}>
      <table className={`${rt} mb-5`}>
        <tbody>
          {Array.from({ length: Math.ceil(info.length / 2) }, (_, i) => (
            <tr key={i}>
              {info.slice(i * 2, i * 2 + 2).map(([k, v]) => <Fragment key={k}><td className="w-36 bg-slate-50">{k}</td><td>{v ?? '-'}</td></Fragment>)}
            </tr>
          ))}
        </tbody>
      </table>

      <h2 className="mb-1 text-sm font-semibold">ค่าเสื่อมราคารายปีงบประมาณ</h2>
      {depOk ? (
        <table className={`${rt} mb-5`}>
          <thead><tr><th>ปีงบประมาณ</th><th>ราคาทุน</th><th>ค่าเสื่อมราคาประจำปี</th><th>ค่าเสื่อมราคาสะสม</th><th>มูลค่าสุทธิ</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.fy}><td className="text-center">{r.fy}</td><td className={num}>{fmtMoney(a.price)}</td><td className={num}>{fmtMoney(r.dep)}</td><td className={num}>{fmtMoney(r.acc)}</td><td className={num}>{fmtMoney(r.bv)}</td></tr>
            ))}
          </tbody>
        </table>
      ) : <p className="mb-5 text-sm text-slate-500">ไม่คิดค่าเสื่อม (ต่ำกว่าเกณฑ์ หรือไม่มีราคา/วันที่ได้มา/อายุการใช้งาน)</p>}

      <h2 className="mb-1 text-sm font-semibold">ประวัติการซ่อมบำรุง</h2>
      <table className={rt}>
        <thead><tr><th>วันที่</th><th>ประเภท</th><th>รายการ</th><th>ค่าใช้จ่าย</th></tr></thead>
        <tbody>
          {(maint ?? []).map((m) => (
            <tr key={m.id}><td className="whitespace-nowrap">{fmtDate(m.reported_on)}</td><td>{MAINT_KIND[m.kind]}</td><td>{[m.symptom, m.action_taken].filter(Boolean).join(' / ') || '-'}</td><td className={num}>{fmtMoney(m.cost)}</td></tr>
          ))}
          {!maint?.length && <tr><td colSpan={4} className="text-center text-slate-400">ไม่มีประวัติ</td></tr>}
        </tbody>
      </table>
    </ReportShell>
  );
}
