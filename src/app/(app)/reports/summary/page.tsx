import { requireLevel } from '@/lib/supabase/server';
import { ReportShell, Sel, num, rt } from '@/components/report';
import { groupBy, loadLookups, loadOrg, loadRegister, sum } from '@/lib/reports';
import { fmtInt, fmtMoney } from '@/lib/format';
import { sp1 } from '@/components/ui';

export default async function SummaryReport({ searchParams }: PageProps<'/reports/summary'>) {
  const sp = await searchParams;
  await requireLevel(1);
  const department = Number(sp1(sp, 'department')) || null;
  const by = sp1(sp, 'by') === 'department' ? 'department' : 'category';
  const [org, lk, rows] = await Promise.all([loadOrg(), loadLookups(), loadRegister({ department })]);
  const groups = [...groupBy(rows, (r) => (by === 'category' ? r.category_name : r.department_name) ?? '(ไม่ระบุ)').entries()]
    .sort((a, b) => sum(b[1], (r) => r.price) - sum(a[1], (r) => r.price));

  return (
    <ReportShell org={org} title={`สรุปมูลค่าครุภัณฑ์ตาม${by === 'category' ? 'หมวด' : 'ฝ่าย/งาน'}`} sub="ครุภัณฑ์ที่ยังใช้งาน (ไม่รวมที่จำหน่าย/โอนออกแล้ว) ณ วันที่พิมพ์" file="สรุปมูลค่าครุภัณฑ์"
      filters={<>
        <Sel name="by" label="จัดกลุ่มตาม" value={by} all={null} options={[{ value: 'category', label: 'หมวด' }, { value: 'department', label: 'ฝ่าย/งาน' }]} />
        <Sel name="department" label="เฉพาะฝ่าย/งาน" value={department} options={lk.departments} />
      </>}>
      <table className={rt}>
        <thead><tr><th>ลำดับ</th><th>{by === 'category' ? 'หมวด' : 'ฝ่าย/งาน'}</th><th>จำนวน</th><th>ราคาทุน</th><th>ค่าเสื่อมสะสม</th><th>มูลค่าคงเหลือ</th><th>ร้อยละของมูลค่า</th></tr></thead>
        <tbody>
          {groups.map(([name, list], i) => (
            <tr key={name}>
              <td className="text-center">{i + 1}</td><td>{name}</td><td className={num}>{fmtInt(list.length)}</td>
              <td className={num}>{fmtMoney(sum(list, (r) => r.price))}</td>
              <td className={num}>{fmtMoney(sum(list, (r) => r.accumulated_depreciation))}</td>
              <td className={num}>{fmtMoney(sum(list, (r) => r.book_value))}</td>
              <td className={num}>{(sum(list, (r) => r.price) / (sum(rows, (r) => r.price) || 1) * 100).toFixed(2)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="font-semibold"><td colSpan={2} className="text-right">รวม</td><td className={num}>{fmtInt(rows.length)}</td>
            <td className={num}>{fmtMoney(sum(rows, (r) => r.price))}</td><td className={num}>{fmtMoney(sum(rows, (r) => r.accumulated_depreciation))}</td>
            <td className={num}>{fmtMoney(sum(rows, (r) => r.book_value))}</td><td className={num}>100.00</td></tr>
        </tfoot>
      </table>
    </ReportShell>
  );
}
