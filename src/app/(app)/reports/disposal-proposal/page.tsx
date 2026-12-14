import { requireLevel } from '@/lib/supabase/server';
import { ReportShell, Signatures, num, rt } from '@/components/report';
import { loadOrg, loadRegister, sum } from '@/lib/reports';
import { fmtDate, fmtInt, fmtMoney } from '@/lib/format';
import { todayISO } from '@/lib/data';

export default async function DisposalProposalReport() {
  await requireLevel(1);
  const [org, rows] = await Promise.all([loadOrg(), loadRegister({ status: 'pending_disposal', building: null })]);
  const now = new Date(`${todayISO()}T00:00:00`).getTime();
  return (
    <ReportShell org={org} title="บัญชีรายละเอียดพัสดุที่ขออนุมัติจำหน่าย" sub={`${fmtInt(rows.length)} รายการ ราคาทุนรวม ${fmtMoney(sum(rows, (r) => r.price))} บาท`} file="บัญชีเสนอจำหน่าย" landscape>
      <table className={rt}>
        <thead><tr><th>ลำดับ</th><th>หมายเลขครุภัณฑ์</th><th>รายการ</th><th>ฝ่าย/งาน</th><th>วันที่ได้มา</th><th>อายุใช้งาน (ปี)</th><th>ราคาทุน</th><th>ค่าเสื่อมสะสม</th><th>มูลค่าคงเหลือ</th><th>สภาพ/เหตุผล</th><th>วิธีที่เสนอ</th></tr></thead>
        <tbody>
          {rows.map((r, i) => {
            const age = r.acquired_on ? ((now - new Date(r.acquired_on).getTime()) / (365.25 * 86400000)).toFixed(1) : '-';
            return (
              <tr key={r.id}>
                <td className="text-center">{i + 1}</td><td className="whitespace-nowrap">{r.asset_code}</td>
                <td>{r.type_name}</td><td>{r.department_name}</td><td className="whitespace-nowrap">{fmtDate(r.acquired_on)}</td><td className={num}>{age}</td>
                <td className={num}>{fmtMoney(r.price)}</td><td className={num}>{fmtMoney(r.accumulated_depreciation)}</td><td className={num}>{fmtMoney(r.book_value)}</td>
                <td className="w-32"></td><td className="w-28"></td>
              </tr>
            );
          })}
        </tbody>
        <tfoot>
          <tr className="font-semibold"><td colSpan={6} className="text-right">รวม</td><td className={num}>{fmtMoney(sum(rows, (r) => r.price))}</td>
            <td className={num}>{fmtMoney(sum(rows, (r) => r.accumulated_depreciation))}</td><td className={num}>{fmtMoney(sum(rows, (r) => r.book_value))}</td><td colSpan={2}></td></tr>
        </tfoot>
      </table>
      <Signatures people={[
        { label: 'เจ้าหน้าที่พัสดุ', name: org?.supply_officer, position: org?.supply_officer_position },
        { label: 'หัวหน้าเจ้าหน้าที่พัสดุ', name: org?.supply_head, position: org?.supply_head_position },
        { label: 'ผู้อนุมัติ', name: org?.director, position: org?.director_position },
      ]} />
    </ReportShell>
  );
}
