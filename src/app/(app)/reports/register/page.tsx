import { requireLevel } from '@/lib/supabase/server';
import { ReportShell, Sel, Signatures, fyOptions, num, rt } from '@/components/report';
import { loadLookups, loadOrg, loadRegister, sum } from '@/lib/reports';
import { STATUS_LABEL, fmtDate, fmtInt, fmtMoney, opts } from '@/lib/format';
import { fiscalYear } from '@/lib/data';
import { sp1 } from '@/components/ui';

export default async function RegisterReport({ searchParams }: PageProps<'/reports/register'>) {
  const sp = await searchParams;
  await requireLevel(1);
  const category = Number(sp1(sp, 'category')) || null;
  const department = Number(sp1(sp, 'department')) || null;
  const batch = /^[0-9a-f-]{36}$/.test(sp1(sp, 'batch')) ? sp1(sp, 'batch') : null;
  const fy = Number(sp1(sp, 'fy')) || null;
  const status = sp1(sp, 'status') || 'in_use';
  const [org, lk, rows] = await Promise.all([loadOrg(), loadLookups(), loadRegister({ batch, category, department, fy, status: batch ? 'all' : status })]);
  const label = (list: { value: number; label: string }[], v: number | null) => list.find((x) => x.value === v)?.label;
  const sub = [label(lk.categories, category) && `หมวด${label(lk.categories, category)}`, label(lk.departments, department), fy && `ได้มาในปีงบประมาณ ${fy}`, batch && rows[0] && `ชุดรับเข้า ${rows[0].type_name} ${rows.length} รายการ`]
    .filter(Boolean).join(' · ');

  return (
    <ReportShell org={org} title="ทะเบียนคุมครุภัณฑ์" sub={sub || 'ทุกหมวด ทุกฝ่าย/งาน'} file="ทะเบียนคุมครุภัณฑ์" landscape
      filters={<>
        <Sel name="category" label="หมวด" value={category} options={lk.categories} />
        <Sel name="department" label="ฝ่าย/งาน" value={department} options={lk.departments} />
        <Sel name="fy" label="ปีงบที่ได้มา" value={fy} options={fyOptions(fiscalYear(), 30)} />
        <Sel name="status" label="สถานะ" value={status} all={null} options={[{ value: 'in_use', label: 'ยังใช้งาน (ไม่รวมจำหน่าย)' }, { value: 'all', label: 'ทุกสถานะ' }, ...opts(STATUS_LABEL)]} />
      </>}>
      <table className={rt}>
        <thead>
          <tr><th>ลำดับ</th><th>หมายเลขครุภัณฑ์</th><th>ชื่อ/ยี่ห้อ/รุ่น</th><th>หมวด</th><th>วันที่ได้มา</th><th>ราคา (บาท)</th><th>วิธีได้มา</th><th>ฝ่าย/งาน</th><th>สถานะ</th></tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.id}>
              <td className="text-center">{i + 1}</td>
              
              <td className="whitespace-nowrap">{r.asset_code}</td>
              <td>{r.type_name}{r.brand_model ? ` / ${r.brand_model}` : ''}{r.serial_no ? ` S/N ${r.serial_no}` : ''}</td>
              <td>{r.category_name}</td>
              <td className="whitespace-nowrap">{fmtDate(r.acquired_on)}</td>
              <td className={num}>{fmtMoney(r.price)}</td>
              <td>{r.acquisition_text}</td>
              <td>{r.department_name}</td>
              <td>{STATUS_LABEL[r.status]}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="font-semibold"><td colSpan={5} className="text-right">รวม {fmtInt(rows.length)} รายการ</td><td className={num}>{fmtMoney(sum(rows, (r) => r.price))}</td><td colSpan={3}></td></tr>
        </tfoot>
      </table>
      <Signatures people={[
        { label: 'เจ้าหน้าที่พัสดุ', name: org?.supply_officer, position: org?.supply_officer_position },
        { label: 'หัวหน้าเจ้าหน้าที่พัสดุ', name: org?.supply_head, position: org?.supply_head_position },
      ]} />
    </ReportShell>
  );
}
