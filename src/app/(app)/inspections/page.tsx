import Link from 'next/link';
import AdminDelete from '@/components/admin-delete';
import { requireLevel, roleLevel } from '@/lib/supabase/server';
import { Empty, Flash, PageHeader, td, th, thead, tr } from '@/components/ui';
import { fmtDate, fmtInt } from '@/lib/format';
import { fiscalYear } from '@/lib/data';
import RoundForm from './round-form';

const STATUS: Record<string, string> = { draft: 'ร่าง', in_progress: 'กำลังตรวจ', completed: 'เสร็จสิ้น' };

export default async function InspectionsPage({ searchParams }: PageProps<'/inspections'>) {
  const sp = await searchParams;
  const { supabase, profile } = await requireLevel(1);
  const { data: rounds } = await supabase.from('art_inspection_rounds').select('*').order('fiscal_year', { ascending: false });
  const counts = await Promise.all((rounds ?? []).map((r) =>
    supabase.from('art_inspection_items').select('id', { count: 'exact', head: true }).eq('round_id', r.id).then((x) => x.count ?? 0)));

  return (
    <div className="max-w-6xl">
      <PageHeader title="ตรวจสอบพัสดุประจำปี" sub="ระเบียบฯ ข้อ 213: ตรวจสอบพัสดุที่มีอยู่ ณ วันสิ้นปีงบประมาณ และรายงานภายใน 30 วันทำการ" />
      <Flash sp={sp} />
      {roleLevel(profile?.role) >= 3 && (
        <details className="mb-5">
          <summary className="btn-primary inline-flex cursor-pointer list-none">+ สร้างรอบตรวจสอบ</summary>
          <div className="mt-3"><RoundForm defaultFy={fiscalYear()} /></div>
        </details>
      )}
      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className={thead}><tr><th className={th}>ปีงบประมาณ</th><th className={th}>คำสั่งแต่งตั้ง</th><th className={th}>กรรมการ</th><th className={th}>ตรวจแล้ว</th><th className={th}>สถานะ</th><th className={th}></th></tr></thead>
          <tbody>
            {(rounds ?? []).map((r, i) => (
              <tr key={r.id} className={tr}>
                <td className={`${td} font-medium`}>{r.fiscal_year}</td>
                <td className={td}>{r.order_no ?? '-'}<span className="block text-xs text-slate-400">{fmtDate(r.order_date)}</span></td>
                <td className={td}>{(r.committee as { name: string }[]).map((c) => c.name).join(', ') || '-'}</td>
                <td className={`${td} tabular-nums`}>{fmtInt(counts[i])}</td>
                <td className={td}>{STATUS[r.status]}</td>
                <td className={td}><Link className="text-teal-700 hover:underline" href={`/inspections/${r.id}`}>เปิด</Link>{roleLevel(profile?.role) >= 4 && <span className="ml-3"><AdminDelete kind="round" id={r.id} back="/inspections" message={`ลบรอบตรวจสอบปีงบ ${r.fiscal_year} และผลตรวจทั้งหมดในรอบนี้? กู้คืนไม่ได้`} /></span>}</td>
              </tr>
            ))}
            {rounds?.length === 0 && <Empty cols={6} text="ยังไม่มีรอบตรวจสอบ" />}
          </tbody>
        </table>
      </div>
    </div>
  );
}
