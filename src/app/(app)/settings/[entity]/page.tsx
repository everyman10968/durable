import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireLevel, roleLevel } from '@/lib/supabase/server';
import { isMasterKey, masterDef, MASTER, MERGEABLE, usageHref } from '@/lib/master-data';
import { normCode } from '@/lib/data';
import { Empty, Flash, PageHeader, Pager, sp1, td, th, thead, tr } from '@/components/ui';
import { fmtInt } from '@/lib/format';
import MasterForm from './master-form';
import { deleteMaster, mergeMaster } from '../actions';
import ConfirmButton from '@/components/confirm-button';

const PAGE = 50;

export default async function MasterPage({ params, searchParams }: PageProps<'/settings/[entity]'>) {
  const { entity } = await params;
  if (!isMasterKey(entity)) notFound();
  const def = masterDef(entity);
  const sp = await searchParams;
  const q = sp1(sp, 'q').replace(/[,()"\\%]/g, ' ').trim();
  const page = Math.max(1, Number(sp1(sp, 'page')) || 1);
  const editId = Number(sp1(sp, 'edit')) || null;
  const { supabase, profile } = await requireLevel(3);
  const isAdmin = roleLevel(profile?.role) >= 4;

  let query = supabase.from(def.table).select('*', { count: 'exact' });
  if (q) query = query.or(def.search.map((c) => `${c}.ilike.%${c === 'code' ? normCode(q) : q}%`).join(','));
  const refKeys = [...new Set(def.fields.filter((f) => f.type === 'ref').map((f) => f.ref!))];

  const [{ data: rows, count, error }, editRow, ...refLists] = await Promise.all([
    query.order(def.order).order('id').range((page - 1) * PAGE, page * PAGE - 1),
    editId ? supabase.from(def.table).select('*').eq('id', editId).maybeSingle().then((r) => r.data) : Promise.resolve(null),
    ...refKeys.map((k) => supabase.from(MASTER[k as keyof typeof MASTER].table).select('id, name').order('name').then((r) => r.data ?? [])),
  ]);
  // จำนวนครุภัณฑ์ที่ใช้แต่ละรายการ และรายชื่อทั้งหมดสำหรับเลือกรวม
  const countable = MERGEABLE.includes(entity);
  const [usageRes, allRows] = countable
    ? await Promise.all([
        supabase.rpc('art_master_usage', { p_entity: entity }),
        isAdmin && editRow ? supabase.from(def.table).select('id, name').neq('id', editId!).order('name').then((r) => r.data ?? []) : Promise.resolve([]),
      ])
    : [null, []];
  const usage = new Map(((usageRes?.data ?? []) as { id: number; in_use: number; disposed: number; repairs: number }[]).map((u) => [u.id, u]));
  const refs = Object.fromEntries(refKeys.map((k, i) => [k, refLists[i] as { id: number; name: string }[]]));
  const refName = (k: string, id: unknown) => refs[k]?.find((o) => o.id === id)?.name ?? '-';
  const listFields = def.fields.filter((f) => f.list);
  const pages = Math.max(1, Math.ceil((count ?? 0) / PAGE));
  const href = (p: number, extra = '') => `/settings/${entity}?${new URLSearchParams({ ...(q ? { q } : {}), ...(p > 1 ? { page: String(p) } : {}) })}${extra}`;

  return (
    <div className="max-w-6xl">
      <PageHeader title={def.title} sub={def.description} />
      <Flash sp={sp} />
      <MasterForm entity={entity} def={def} row={editRow as Record<string, unknown> | null} refs={refs} q={q} />
      {countable && isAdmin && editRow && (
        <form action={mergeMaster} className="card mt-3 flex flex-wrap items-center gap-2 border-amber-200 bg-amber-50/50 p-4 text-sm">
          <input type="hidden" name="_entity" value={entity} />
          <input type="hidden" name="from" value={String(editId)} />
          <span>รวม <b>{String((editRow as Record<string, unknown>).name)}</b> เข้ากับ</span>
          <select className="input max-w-xs" name="to" defaultValue="" required>
            <option value="" disabled>— เลือกรายการที่จะเก็บไว้ —</option>
            {(allRows as { id: number; name: string }[]).map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
          </select>
          <ConfirmButton className="btn-secondary" message="ย้ายครุภัณฑ์และประวัติทั้งหมดไปที่รายการที่เลือก แล้วลบรายการนี้? ย้อนกลับไม่ได้">รวมรายการ</ConfirmButton>
          <span className="text-xs text-slate-500">ใช้เมื่อชื่อซ้ำ/คล้ายกัน ครุภัณฑ์และประวัติจะย้ายไปที่รายการที่เลือก แล้วลบรายการนี้</span>
        </form>
      )}

      <form className="mt-6 flex gap-2" action={`/settings/${entity}`}>
        <input className="input max-w-sm" name="q" defaultValue={q} placeholder="ค้นหา…" />
        <button className="btn-secondary">ค้นหา</button>
        <span className="ml-auto self-center text-sm text-slate-500">{fmtInt(count ?? 0)} รายการ</span>
      </form>
      {error && <p className="mt-2 text-red-600">{error.message}</p>}

      <div className="card mt-3 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className={thead}>
            <tr>
              <th className={th}>#</th>
              {listFields.map((f) => <th key={f.key} className={th}>{f.label}</th>)}
              {countable && <><th className={`${th} text-right`}>ใช้งาน</th><th className={`${th} text-right`}>จำหน่าย</th></>}
              {entity === 'vendors' && <th className={`${th} text-right`}>งานซ่อม</th>}
              {def.hasActive && <th className={th}>สถานะ</th>}
              <th className={th}></th>
            </tr>
          </thead>
          <tbody>
            {(rows ?? []).map((r: Record<string, unknown>) => (
              <tr key={String(r.id)} className={`${tr} ${editId === r.id ? 'bg-teal-50' : ''}`}>
                <td className={`${td} tabular-nums text-slate-400`}>{String(r.id)}</td>
                {listFields.map((f) => (
                  <td key={f.key} className={td}>
                    {f.type === 'bool' ? (r[f.key] ? '✓' : '') : f.type === 'ref' ? refName(f.ref!, r[f.key]) : String(r[f.key] ?? '-')}
                  </td>
                ))}
                {countable && [false, true].map((gone) => {
                  const u = usage.get(Number(r.id));
                  const n = Number((gone ? u?.disposed : u?.in_use) ?? 0);
                  return (
                    <td key={String(gone)} className={`${td} text-right tabular-nums`}>
                      {n ? <Link className={gone ? 'text-slate-500 hover:underline' : 'text-teal-700 hover:underline'} href={usageHref(entity, Number(r.id), gone)}>{fmtInt(n)}</Link> : <span className="text-slate-300">0</span>}
                    </td>
                  );
                })}
                {entity === 'vendors' && (
                  <td className={`${td} text-right tabular-nums`}>
                    {usage.get(Number(r.id))?.repairs ? <Link className="text-teal-700 hover:underline" href={`/maintenance?status=all&vendor=${r.id}`}>{fmtInt(Number(usage.get(Number(r.id))!.repairs))}</Link> : <span className="text-slate-300">0</span>}
                  </td>
                )}
                {def.hasActive && <td className={td}>{r.active ? <span className="text-emerald-700">ใช้งาน</span> : <span className="text-slate-400">ปิด</span>}</td>}
                <td className={`${td} whitespace-nowrap text-right`}>
                  <Link className="text-teal-700 hover:underline" href={href(page, `&edit=${r.id}`)}>แก้ไข</Link>
                  {isAdmin && (
                    <form action={deleteMaster} className="ml-3 inline">
                      <input type="hidden" name="_entity" value={entity} />
                      <input type="hidden" name="_id" value={String(r.id)} />
                      <ConfirmButton className="text-red-600 hover:underline" message={`ลบ "${String(r.name ?? r.code ?? r.id)}" ? ลบแล้วกู้คืนไม่ได้`}>ลบ</ConfirmButton>
                    </form>
                  )}
                </td>
              </tr>
            ))}
            {rows?.length === 0 && <Empty cols={listFields.length + 3 + (countable ? 2 : 0) + (entity === 'vendors' ? 1 : 0)} />}
          </tbody>
        </table>
      </div>
      <Pager page={page} pages={pages} href={(p) => href(p)} />
    </div>
  );
}
