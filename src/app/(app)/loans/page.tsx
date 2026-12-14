import Link from 'next/link';
import AdminDelete from '@/components/admin-delete';
import { requireLevel, roleLevel } from '@/lib/supabase/server';
import { Empty, Flash, PageHeader, Pager, sp1, td, th, thead, tr } from '@/components/ui';
import { LOAN_STATUS, LOAN_TYPE, fmtDate, fmtInt } from '@/lib/format';
import { todayISO } from '@/lib/data';
import { loanAction } from '../workflow-actions';
import LoanForm from './loan-form';

const PAGE = 50;
const CLS: Record<string, string> = {
  requested: 'bg-amber-50 text-amber-700', approved: 'bg-sky-50 text-sky-700', on_loan: 'bg-sky-50 text-sky-700',
  overdue: 'bg-red-50 text-red-700', returned: 'bg-emerald-50 text-emerald-700', rejected: 'bg-slate-100 text-slate-500',
};

export default async function LoansPage({ searchParams }: PageProps<'/loans'>) {
  const sp = await searchParams;
  const { supabase, profile } = await requireLevel(1);
  const canEdit = roleLevel(profile?.role) >= 3;
  const status = sp1(sp, 'status') || 'open';
  const page = Math.max(1, Number(sp1(sp, 'page')) || 1);
  const today = todayISO();

  let q = supabase.from('art_loans')
    .select('*, art_assets!inner(register_no, asset_code, art_asset_types(name))', { count: 'exact' });
  if (status === 'open') q = q.in('status', ['requested', 'approved', 'on_loan', 'overdue']);
  else if (status !== 'all') q = q.eq('status', status);
  const { data, count } = await q.order('requested_on', { ascending: false }).order('id', { ascending: false }).range((page - 1) * PAGE, page * PAGE - 1);

  return (
    <div>
      <PageHeader title="ยืม-คืนครุภัณฑ์" sub="ตามระเบียบฯ ข้อ 207–211: ยืมต้องมีหลักฐาน ผู้มีอำนาจอนุมัติ และติดตามคืนเมื่อครบกำหนด" />
      <Flash sp={sp} />
      {canEdit && (
        <details className="mb-5" open={sp1(sp, 'new') === '1'}>
          <summary className="btn-primary inline-flex cursor-pointer list-none">+ บันทึกการยืม</summary>
          <div className="mt-3"><LoanForm today={today} /></div>
        </details>
      )}
      <form className="mb-3 flex gap-2">
        <select name="status" defaultValue={status} className="input w-auto">
          <option value="open">ยังไม่คืน</option>
          <option value="all">ทั้งหมด</option>
          {Object.entries(LOAN_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <button className="btn-secondary">กรอง</button>
        <span className="ml-auto self-center text-sm text-slate-500">{fmtInt(count ?? 0)} รายการ</span>
      </form>
      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className={thead}>
            <tr><th className={th}>วันที่ยืม</th><th className={th}>ครุภัณฑ์</th><th className={th}>ผู้ยืม</th><th className={th}>ประเภท/วัตถุประสงค์</th><th className={th}>กำหนดคืน</th><th className={th}>สถานะ</th><th className={th}></th></tr>
          </thead>
          <tbody>
            {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
            {(data ?? []).map((l: any) => {
              const late = l.status === 'on_loan' && l.due_on && l.due_on < today;
              return (
                <tr key={l.id} className={tr}>
                  <td className={`${td} whitespace-nowrap`}>{fmtDate(l.requested_on)}</td>
                  <td className={td}><Link className="text-teal-700 hover:underline" href={`/assets/${l.asset_id}`}>{l.art_assets.asset_code ?? '(ไม่มีหมายเลข)'}</Link> {l.art_assets.art_asset_types?.name}</td>
                  <td className={td}>{l.borrower_name}<span className="block text-xs text-slate-400">{l.borrower_org}</span></td>
                  <td className={td}>{LOAN_TYPE[l.loan_type]}<span className="block text-xs text-slate-400">{l.purpose}</span></td>
                  <td className={`${td} whitespace-nowrap ${late ? 'font-medium text-red-600' : ''}`}>{fmtDate(l.due_on)}{late && ' (เกินกำหนด)'}</td>
                  <td className={td}>
                    <span className={`badge ${CLS[late ? 'overdue' : l.status]}`}>{late ? 'เกินกำหนด' : LOAN_STATUS[l.status]}</span>
                    {l.returned_on && <span className="block text-xs text-slate-400">คืน {fmtDate(l.returned_on)} · {l.return_condition}</span>}
                  </td>
                  <td className={`${td} whitespace-nowrap`}>
                    {canEdit && l.status === 'requested' && (
                      <form action={loanAction} className="flex gap-1">
                        <input type="hidden" name="id" value={l.id} />
                        <button name="op" value="approve" className="btn-secondary py-1 text-xs">อนุมัติ/ส่งมอบ</button>
                        <button name="op" value="reject" className="py-1 text-xs text-red-600 hover:underline">ไม่อนุมัติ</button>
                      </form>
                    )}
                    {canEdit && ['on_loan', 'approved', 'overdue'].includes(l.status) && (
                      <form action={loanAction} className="flex items-center gap-1">
                        <input type="hidden" name="id" value={l.id} />
                        <input type="hidden" name="op" value="return" />
                        <select name="return_condition" className="input w-auto py-1 text-xs">
                          <option>ปกติ</option><option>ชำรุด</option><option>เสียหาย/สูญหาย</option>
                        </select>
                        <button className="btn-secondary py-1 text-xs">รับคืน</button>
                      </form>
                    )}
                    {roleLevel(profile?.role) >= 4 && <AdminDelete kind="loan" id={l.id} back="/loans?status=all" />}
                  </td>
                </tr>
              );
            })}
            {data?.length === 0 && <Empty cols={7} />}
          </tbody>
        </table>
      </div>
      <Pager page={page} pages={Math.ceil((count ?? 0) / PAGE)} href={(p) => `/loans?status=${status}&page=${p}`} />
    </div>
  );
}
