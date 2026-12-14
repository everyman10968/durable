import { requireLevel } from '@/lib/supabase/server';
import { ReportShell, Sel, num, rt } from '@/components/report';
import { groupBy, loadLookups, loadOrg, loadRegister, sum } from '@/lib/reports';
import { STATUS_LABEL, fmtDate, fmtInt, fmtMoney } from '@/lib/format';
import { sp1 } from '@/components/ui';

export default async function ByDepartmentReport({ searchParams }: PageProps<'/reports/by-department'>) {
  const sp = await searchParams;
  await requireLevel(1);
  const department = Number(sp1(sp, 'department')) || null;
  const [org, lk, rows] = await Promise.all([loadOrg(), loadLookups(), loadRegister({ department })]);
  const groups = [...groupBy(rows, (r) => r.department_name ?? '(ไม่ระบุฝ่าย/งาน)').entries()].sort((a, b) => a[0].localeCompare(b[0], 'th'));

  return (
    <ReportShell org={org} title="บัญชีครุภัณฑ์ประจำฝ่าย/งาน" sub={`ครุภัณฑ์ที่ยังใช้งาน ${fmtInt(rows.length)} รายการ ${groups.length} ฝ่าย/งาน`} file="บัญชีครุภัณฑ์ประจำฝ่าย"
      filters={<Sel name="department" label="ฝ่าย/งาน" value={department} options={lk.departments} />}>
      {groups.map(([name, list], gi) => (
        <section key={name} className={gi > 0 ? 'mt-8 print:break-before-page' : ''}>
          <h2 className="mb-2 font-semibold">{name} <span className="text-sm font-normal text-slate-500">({fmtInt(list.length)} รายการ มูลค่า {fmtMoney(sum(list, (r) => r.price))} บาท)</span></h2>
          <table className={rt}>
            <thead><tr><th>ลำดับ</th><th>หมายเลขครุภัณฑ์</th><th>รายการ</th><th>สถานที่ตั้ง</th><th>ผู้รับผิดชอบ</th><th>วันที่ได้มา</th><th>ราคา</th><th>สถานะ</th></tr></thead>
            <tbody>
              {list.map((r, i) => (
                <tr key={r.id}>
                  <td className="text-center">{i + 1}</td><td className="whitespace-nowrap">{r.asset_code}</td>
                  <td>{r.type_name}{r.brand_model ? ` / ${r.brand_model}` : ''}</td><td>{r.location}</td><td>{r.responsible_person}</td>
                  <td className="whitespace-nowrap">{fmtDate(r.acquired_on)}</td><td className={num}>{fmtMoney(r.price)}</td><td>{STATUS_LABEL[r.status]}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="mt-6 grid grid-cols-2 gap-10 text-center text-sm print:break-inside-avoid">
            <div>ลงชื่อ ......................................... ผู้รับผิดชอบ/หัวหน้าฝ่าย<br />( ......................................... )</div>
            <div>ลงชื่อ ......................................... เจ้าหน้าที่พัสดุ<br />( {org?.supply_officer || '.........................................'} )</div>
          </div>
        </section>
      ))}
    </ReportShell>
  );
}
