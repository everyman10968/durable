import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireLevel, roleLevel } from '@/lib/supabase/server';
import { Flash, PageHeader, td, th, thead, tr } from '@/components/ui';
import ConfirmButton from '@/components/confirm-button';
import { STATUS_LABEL, fmtDate, fmtInt, fmtMoney } from '@/lib/format';
import { deleteBatch } from '../../actions';

export default async function BatchPage({ params, searchParams }: PageProps<'/assets/batch/[id]'>) {
  const { id } = await params;
  const sp = await searchParams;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { supabase, profile } = await requireLevel(1);
  const { data: rows } = await supabase.from('art_asset_register')
    .select('id, asset_code, seq_no, type_name, serial_no, department_name, location, acquired_on, price, status, document_no')
    .eq('batch_id', id).order('seq_no').limit(1000);
  if (!rows?.length) notFound();
  const first = rows[0];
  const total = rows.reduce((s, r) => s + Number(r.price ?? 0), 0);

  return (
    <div className="max-w-6xl">
      <Link href="/assets" className="text-sm text-teal-700 hover:underline">‹ ทะเบียนครุภัณฑ์</Link>
      <PageHeader title={`ชุดรับเข้า: ${first.type_name ?? ''}`}
        sub={`${fmtInt(rows.length)} รายการ · ${rows[0].asset_code} ถึง ${rows.at(-1)!.asset_code} · ได้มา ${fmtDate(first.acquired_on)} · มูลค่ารวม ${fmtMoney(total)} บาท${first.document_no ? ` · เอกสาร ${first.document_no}` : ''}`}>
        <Link href={`/reports/register?batch=${id}`} className="btn-secondary">พิมพ์รายการชุดนี้</Link>
        {roleLevel(profile?.role) >= 4 && (
          <form action={deleteBatch}>
            <input type="hidden" name="batch_id" value={id} />
            <ConfirmButton className="btn-secondary text-red-600" message={`ลบครุภัณฑ์ทั้ง ${rows.length} รายการในชุดนี้? กู้คืนไม่ได้`}>ลบทั้งชุด</ConfirmButton>
          </form>
        )}
      </PageHeader>
      <Flash sp={sp} />
      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className={thead}>
            <tr><th className={th}>หมายเลขครุภัณฑ์</th><th className={th}>S/N</th><th className={th}>ฝ่าย/งาน</th><th className={th}>สถานที่ตั้ง</th><th className={`${th} text-right`}>ราคา</th><th className={th}>สถานะ</th><th className={th}></th></tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className={tr}>
                <td className={`${td} font-mono`}><Link href={`/assets/${r.id}`} className="text-teal-700 hover:underline">{r.asset_code}</Link></td>
                <td className={td}>{r.serial_no ?? '-'}</td>
                <td className={td}>{r.department_name ?? '-'}</td>
                <td className={td}>{r.location ?? '-'}</td>
                <td className={`${td} text-right tabular-nums`}>{fmtMoney(r.price)}</td>
                <td className={td}>{STATUS_LABEL[r.status]}</td>
                <td className={td}><Link href={`/assets/${r.id}/edit`} className="text-teal-700 hover:underline">แก้ไข</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
