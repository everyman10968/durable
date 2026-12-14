import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireLevel, roleLevel } from '@/lib/supabase/server';
import { Flash, PageHeader, sp1, td, th, thead, tr } from '@/components/ui';
import ConfirmButton from '@/components/confirm-button';
import { INSPECT_RESULT, INSPECT_STYLE, STATUS_LABEL, fmtDate, fmtInt } from '@/lib/format';
import { fetchAll } from '@/lib/data';
import { applyResults, markRestNormal } from '../actions';
import RoundForm from '../round-form';
import ResultCell from './result-cell';

type Item = { asset_id: number; result: string; note: string | null };
type AssetRow = { id: number; department_id: number | null };

export default async function RoundPage({ params, searchParams }: PageProps<'/inspections/[id]'>) {
  const { id } = await params;
  const sp = await searchParams;
  const roundId = Number(id);
  const { supabase, profile } = await requireLevel(1);
  const level = roleLevel(profile?.role);

  const { data: round } = await supabase.from('art_inspection_rounds').select('*').eq('id', roundId).maybeSingle();
  if (!round) notFound();

  const [items, assets, { data: depts }] = await Promise.all([
    fetchAll<Item>(() => supabase.from('art_inspection_items').select('asset_id, result, note').eq('round_id', roundId).order('id')),
    fetchAll<AssetRow>(() => supabase.from('art_assets').select('id, department_id').not('status', 'in', '(disposed,transferred_out)').order('id')),
    supabase.from('art_departments').select('id, name').order('name'),
  ]);
  const itemMap = new Map(items.map((i) => [i.asset_id, i]));
  const byResult: Record<string, number> = {};
  items.forEach((i) => (byResult[i.result] = (byResult[i.result] ?? 0) + 1));

  // ความคืบหน้ารายฝ่าย/งาน
  const deptStat = new Map<number | null, { total: number; done: number }>();
  for (const a of assets) {
    const s = deptStat.get(a.department_id) ?? { total: 0, done: 0 };
    s.total++;
    if (itemMap.has(a.id)) s.done++;
    deptStat.set(a.department_id, s);
  }
  const deptName = new Map((depts ?? []).map((d) => [d.id, d.name]));
  const deptList = [...deptStat.entries()]
    .map(([did, s]) => ({ id: did, name: did ? deptName.get(did) ?? `#${did}` : '(ไม่ระบุฝ่าย)', ...s }))
    .sort((a, b) => a.name.localeCompare(b.name, 'th'));

  const deptParam = sp1(sp, 'department');
  const selDept = deptParam === 'none' ? null : deptParam ? Number(deptParam) : undefined;
  const onlyPending = sp1(sp, 'pending') === '1';
  const total = assets.length;
  const checked = assets.filter((a) => itemMap.has(a.id)).length;

  let rows: { id: number; register_no: number; asset_code: string | null; type_name: string | null; location: string | null; responsible_person: string | null; status: string }[] = [];
  if (selDept !== undefined) {
    let q = supabase.from('art_asset_register').select('id, register_no, asset_code, type_name, location, responsible_person, status')
      .not('status', 'in', '(disposed,transferred_out)');
    q = selDept === null ? q.is('department_id', null) : q.eq('department_id', selDept);
    rows = (await q.order('type_code').order('seq_no').limit(3000)).data ?? [];
    if (onlyPending) rows = rows.filter((r) => !itemMap.has(r.id));
  }
  const deptHref = (d: number | null, extra = '') => `/inspections/${roundId}?department=${d ?? 'none'}${extra}`;

  return (
    <div className="max-w-6xl">
      <Link href="/inspections" className="text-sm text-teal-700 hover:underline">‹ รอบตรวจสอบทั้งหมด</Link>
      <PageHeader title={`ตรวจสอบพัสดุประจำปีงบประมาณ ${round.fiscal_year}`} sub={`คำสั่งที่ ${round.order_no ?? '-'} ลงวันที่ ${fmtDate(round.order_date)}`}>
        <Link href={`/reports/inspection?round=${roundId}`} className="btn-secondary">พิมพ์รายงานผล</Link>
      </PageHeader>
      <Flash sp={sp} />

      <div className="mb-5 grid gap-3 sm:grid-cols-4 lg:grid-cols-8">
        <div className="card p-3 sm:col-span-2">
          <div className="text-xs text-slate-500">ตรวจแล้ว</div>
          <div className="text-xl font-semibold tabular-nums">{fmtInt(checked)} / {fmtInt(total)}</div>
          <div className="mt-2 h-2 rounded bg-slate-100"><div className="h-2 rounded bg-teal-600" style={{ width: `${total ? (checked / total) * 100 : 0}%` }} /></div>
        </div>
        {Object.entries(INSPECT_RESULT).map(([k, l]) => (
          <div key={k} className={`card p-3 ${INSPECT_STYLE[k]}`}>
            <div className="text-xs">{l}</div>
            <div className="text-xl font-semibold tabular-nums">{fmtInt(byResult[k] ?? 0)}</div>
          </div>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-[16rem_1fr]">
        <aside className="card max-h-[70vh] overflow-y-auto p-2 text-sm">
          <p className="px-2 pb-1 text-xs font-semibold text-slate-400">ฝ่าย/งาน ({deptList.length})</p>
          {deptList.map((d) => (
            <Link key={String(d.id)} href={deptHref(d.id)}
              className={`flex items-center gap-2 rounded px-2 py-1.5 ${selDept === d.id ? 'bg-teal-50 font-medium text-teal-800' : 'hover:bg-slate-50'}`}>
              <span className="min-w-0 flex-1 truncate">{d.name}</span>
              <span className={`text-xs tabular-nums ${d.done === d.total ? 'text-emerald-600' : 'text-slate-400'}`}>{d.done}/{d.total}</span>
            </Link>
          ))}
        </aside>

        <div>
          {selDept === undefined ? (
            <div className="card p-8 text-center text-slate-500">เลือกฝ่าย/งานทางซ้าย เพื่อเริ่มบันทึกผลตรวจทีละรายการ</div>
          ) : (
            <>
              <div className="mb-2 flex flex-wrap items-center gap-2 text-sm">
                <span className="font-medium">{selDept === null ? '(ไม่ระบุฝ่าย)' : deptName.get(selDept)}</span>
                <Link className="text-teal-700 hover:underline" href={deptHref(selDept, onlyPending ? '' : '&pending=1')}>{onlyPending ? 'แสดงทั้งหมด' : 'เฉพาะที่ยังไม่ตรวจ'}</Link>
                {level >= 2 && (
                  <form action={markRestNormal} className="ml-auto">
                    <input type="hidden" name="round_id" value={roundId} />
                    <input type="hidden" name="department_id" value={selDept ?? ''} />
                    <ConfirmButton className="btn-secondary py-1 text-xs" message="ตั้งผล 'ใช้งานได้ปกติ' ให้ทุกรายการที่ยังไม่ได้ตรวจในฝ่ายนี้?">รายการที่เหลือ = ปกติ</ConfirmButton>
                  </form>
                )}
              </div>
              <div className="card overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className={thead}><tr><th className={th}>หมายเลขครุภัณฑ์</th><th className={th}>ครุภัณฑ์</th><th className={th}>สถานที่/ผู้รับผิดชอบ</th><th className={th}>สถานะเดิม</th><th className={`${th} w-56`}>ผลการตรวจ</th></tr></thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr key={r.id} className={tr}>
                        <td className={td}><Link className="text-teal-700 hover:underline" href={`/assets/${r.id}`}>{r.asset_code ?? '(ไม่มีหมายเลข)'}</Link></td>
                        <td className={td}>{r.type_name}</td>
                        <td className={td}>{r.location ?? '-'}<span className="block text-xs text-slate-400">{r.responsible_person}</span></td>
                        <td className={td}>{STATUS_LABEL[r.status]}</td>
                        <td className={td}><ResultCell roundId={roundId} assetId={r.id} initial={itemMap.get(r.id)?.result ?? ''} disabled={level < 2} /></td>
                      </tr>
                    ))}
                    {rows.length === 0 && <tr><td colSpan={5} className="px-3 py-8 text-center text-slate-400">{onlyPending ? 'ตรวจครบทุกรายการแล้ว' : 'ไม่มีครุภัณฑ์'}</td></tr>}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </div>

      {level >= 3 && (
        <div className="mt-6 grid gap-5 lg:grid-cols-2">
          <form action={applyResults} className="card p-5">
            <input type="hidden" name="round_id" value={roundId} />
            <h2 className="font-semibold">นำผลตรวจไปปรับสถานะครุภัณฑ์</h2>
            <p className="mt-1 text-sm text-slate-500">ชำรุด → ชำรุด · เสื่อมสภาพ/ไม่จำเป็น → รอจำหน่าย · สูญไป/ไม่พบ → สูญไป (ข้อ 214–215)</p>
            <ConfirmButton className="btn-secondary mt-3" message="ปรับสถานะครุภัณฑ์ตามผลตรวจของรอบนี้?">ปรับสถานะตามผลตรวจ</ConfirmButton>
          </form>
          <details className="card p-5">
            <summary className="cursor-pointer font-semibold">แก้ไขข้อมูลรอบตรวจ/คณะกรรมการ</summary>
            <div className="mt-3"><RoundForm round={round} /></div>
          </details>
        </div>
      )}
    </div>
  );
}
