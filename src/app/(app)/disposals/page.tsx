import Link from 'next/link';
import { requireLevel, roleLevel } from '@/lib/supabase/server';
import { Empty, Flash, PageHeader, Pager, sp1, td, th, thead, tr } from '@/components/ui';
import { DISPOSAL_METHOD, STATUS_LABEL, fmtDate, fmtInt, fmtMoney } from '@/lib/format';
import { fiscalRange, fiscalYear, todayISO } from '@/lib/data';
import { cancelDisposal, cancelPendingDisposal, markPendingDisposal } from '../workflow-actions';
import ConfirmButton from '@/components/confirm-button';
import DisposeForm from './dispose-form';

const PAGE = 50;
const TABS = [
  { key: 'history', label: 'ประวัติการจำหน่าย' },
  { key: 'pending', label: 'รอจำหน่าย' },
  { key: 'candidates', label: 'ชำรุด/สูญไป (เสนอจำหน่าย)' },
];

export default async function DisposalsPage({ searchParams }: PageProps<'/disposals'>) {
  const sp = await searchParams;
  const { supabase, profile } = await requireLevel(1);
  const canEdit = roleLevel(profile?.role) >= 3;
  const tab = sp1(sp, 'tab') || 'history';
  const page = Math.max(1, Number(sp1(sp, 'page')) || 1);
  const fy = Number(sp1(sp, 'fy')) || null;
  const curFy = fiscalYear();

  return (
    <div>
      <PageHeader title="จำหน่ายพัสดุ" sub="ระเบียบฯ ข้อ 215: ขาย แลกเปลี่ยน โอน แปรสภาพ/ทำลาย และจำหน่ายเป็นสูญ (ข้อ 217)" />
      <Flash sp={sp} />
      <div className="mb-4 flex gap-1 border-b border-slate-200 text-sm print:hidden">
        {TABS.map((t) => (
          <Link key={t.key} href={`/disposals?tab=${t.key}`}
            className={`-mb-px border-b-2 px-4 py-2 ${tab === t.key ? 'border-teal-600 font-medium text-teal-800' : 'border-transparent text-slate-500 hover:text-slate-800'}`}>
            {t.label}
          </Link>
        ))}
      </div>
      {tab === 'history' && <History />}
      {tab === 'pending' && <Pending />}
      {tab === 'candidates' && <Candidates />}
    </div>
  );

  async function History() {
    let q = supabase.from('art_disposals')
      .select('id, method, approved_doc_no, approved_on, disposed_on, proceeds, recipient, note, asset_id, art_assets!inner(register_no, asset_code, price, art_asset_types(name))', { count: 'exact' });
    if (fy) { const r = fiscalRange(fy); q = q.gte('disposed_on', r.from).lte('disposed_on', r.to); }
    const { data, count } = await q.order('disposed_on', { ascending: false, nullsFirst: false }).order('id', { ascending: false }).range((page - 1) * PAGE, page * PAGE - 1);
    return (
      <>
        <form className="mb-3 flex gap-2">
          <input type="hidden" name="tab" value="history" />
          <select name="fy" defaultValue={fy ?? ''} className="input w-auto">
            <option value="">ทุกปีงบ</option>
            {Array.from({ length: 15 }, (_, i) => curFy - i).map((y) => <option key={y} value={y}>ปีงบ {y}</option>)}
          </select>
          <button className="btn-secondary">กรอง</button>
          <span className="ml-auto self-center text-sm text-slate-500">{fmtInt(count ?? 0)} รายการ</span>
        </form>
        <div className="card overflow-x-auto">
          <table className="w-full text-sm">
            <thead className={thead}><tr><th className={th}>วันที่จำหน่าย</th><th className={th}>ครุภัณฑ์</th><th className={`${th} text-right`}>ราคาทุน</th><th className={th}>วิธี</th><th className={th}>เลขที่อนุมัติ</th><th className={`${th} text-right`}>เงินที่ได้</th><th className={th}>หมายเหตุ</th>{roleLevel(profile?.role) >= 4 && <th className={th}></th>}</tr></thead>
            <tbody>
              {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
              {(data ?? []).map((d: any) => (
                <tr key={d.id} className={tr}>
                  <td className={`${td} whitespace-nowrap`}>{fmtDate(d.disposed_on)}</td>
                  <td className={td}><Link className="text-teal-700 hover:underline" href={`/assets/${d.asset_id}`}>{d.art_assets.asset_code ?? '(ไม่มีหมายเลข)'}</Link> {d.art_assets.art_asset_types?.name}</td>
                  <td className={`${td} text-right tabular-nums`}>{fmtMoney(d.art_assets.price)}</td>
                  <td className={td}>{DISPOSAL_METHOD[d.method]}</td>
                  <td className={td}>{d.approved_doc_no ?? '-'}</td>
                  <td className={`${td} text-right tabular-nums`}>{fmtMoney(d.proceeds)}</td>
                  <td className={`${td} max-w-xs truncate`} title={d.note ?? ''}>{d.recipient ?? d.note ?? '-'}</td>
                  {roleLevel(profile?.role) >= 4 && <td className={td}><form action={cancelDisposal}><input type="hidden" name="id" value={d.id} /><ConfirmButton className="whitespace-nowrap text-xs text-red-600 hover:underline" message="ยกเลิกการจำหน่ายรายการนี้? ครุภัณฑ์จะกลับไปเป็น รอจำหน่าย">ยกเลิก</ConfirmButton></form></td>}
                </tr>
              ))}
              {data?.length === 0 && <Empty cols={7} />}
            </tbody>
          </table>
        </div>
        <Pager page={page} pages={Math.ceil((count ?? 0) / PAGE)} href={(p) => `/disposals?tab=history${fy ? `&fy=${fy}` : ''}&page=${p}`} />
      </>
    );
  }

  async function Pending() {
    const { data } = await supabase.from('art_asset_register')
      .select('id, register_no, asset_code, type_name, department_name, acquired_on, price, book_value')
      .eq('status', 'pending_disposal').order('type_code').order('seq_no').limit(1000);
    const rows = data ?? [];
    const table = (
      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className={thead}><tr>{canEdit && <th className={th}></th>}<th className={th}>หมายเลขครุภัณฑ์</th><th className={th}>ครุภัณฑ์</th><th className={th}>ฝ่าย/งาน</th><th className={th}>ได้มา</th><th className={`${th} text-right`}>ราคาทุน</th><th className={`${th} text-right`}>มูลค่าคงเหลือ</th>{canEdit && <th className={th}></th>}</tr></thead>
          <tbody>
            {rows.map((a) => (
              <tr key={a.id} className={tr}>
                {canEdit && <td className={td}><input type="checkbox" name="asset_id" value={a.id} form="dispose-form" /></td>}
                <td className={td}><Link className="text-teal-700 hover:underline" href={`/assets/${a.id}`}>{a.asset_code ?? '(ไม่มีหมายเลข)'}</Link></td>
                <td className={td}>{a.type_name}</td>
                <td className={td}>{a.department_name ?? '-'}</td>
                <td className={`${td} whitespace-nowrap`}>{fmtDate(a.acquired_on)}</td>
                <td className={`${td} text-right tabular-nums`}>{fmtMoney(a.price)}</td>
                <td className={`${td} text-right tabular-nums`}>{fmtMoney(a.book_value)}</td>
                {canEdit && (
                  <td className={td}>
                    <form action={cancelPendingDisposal}><input type="hidden" name="asset_id" value={a.id} /><button className="text-xs text-slate-500 hover:underline">ถอนออก</button></form>
                  </td>
                )}
              </tr>
            ))}
            {rows.length === 0 && <Empty cols={8} text="ไม่มีรายการรอจำหน่าย — เลือกจากแท็บ ชำรุด/สูญไป หรือจากผลตรวจสอบประจำปี" />}
          </tbody>
        </table>
      </div>
    );
    return (
      <>
        <p className="mb-3 text-sm text-slate-500">{fmtInt(rows.length)} รายการ · <Link className="text-teal-700 hover:underline" href="/reports/disposal-proposal">พิมพ์บัญชีเสนอจำหน่าย</Link></p>
        {table}
        {canEdit && rows.length > 0 && <div className="mt-5"><DisposeForm today={todayISO()} /></div>}
      </>
    );
  }

  async function Candidates() {
    const { data } = await supabase.from('art_asset_register')
      .select('id, register_no, asset_code, type_name, department_name, acquired_on, price, status')
      .in('status', ['broken', 'lost']).order('type_code').order('seq_no').limit(1000);
    const rows = data ?? [];
    return (
      <form action={markPendingDisposal}>
        <div className="mb-3 flex items-center gap-3">
          <span className="text-sm text-slate-500">{fmtInt(rows.length)} รายการที่สถานะชำรุดหรือสูญไป</span>
          {canEdit && rows.length > 0 && <button className="btn-primary ml-auto">ย้ายที่เลือกไป &quot;รอจำหน่าย&quot;</button>}
        </div>
        <div className="card overflow-x-auto">
          <table className="w-full text-sm">
            <thead className={thead}><tr>{canEdit && <th className={th}></th>}<th className={th}>หมายเลขครุภัณฑ์</th><th className={th}>ครุภัณฑ์</th><th className={th}>ฝ่าย/งาน</th><th className={th}>ได้มา</th><th className={`${th} text-right`}>ราคา</th><th className={th}>สถานะ</th></tr></thead>
            <tbody>
              {rows.map((a) => (
                <tr key={a.id} className={tr}>
                  {canEdit && <td className={td}><input type="checkbox" name="asset_id" value={a.id} /></td>}
                  <td className={td}><Link className="text-teal-700 hover:underline" href={`/assets/${a.id}`}>{a.asset_code ?? '(ไม่มีหมายเลข)'}</Link></td>
                  <td className={td}>{a.type_name}</td>
                  <td className={td}>{a.department_name ?? '-'}</td>
                  <td className={td}>{fmtDate(a.acquired_on)}</td>
                  <td className={`${td} text-right tabular-nums`}>{fmtMoney(a.price)}</td>
                  <td className={td}>{STATUS_LABEL[a.status]}</td>
                </tr>
              ))}
              {rows.length === 0 && <Empty cols={7} text="ไม่มีครุภัณฑ์ที่สถานะชำรุดหรือสูญไป" />}
            </tbody>
          </table>
        </div>
      </form>
    );
  }
}
