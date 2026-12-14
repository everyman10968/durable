import Link from 'next/link';
import { requireLevel, roleLevel } from '@/lib/supabase/server';
import { Empty, Flash, PageHeader, Pager, sp1, td, th, thead, tr } from '@/components/ui';
import { AUDIT_CHECKS, AUDIT_GROUPS, type AuditCount, type AuditRow } from '@/lib/audit';
import { fmtInt } from '@/lib/format';
import { toggleAck } from './actions';

const PAGE = 100;

export default async function AuditPage({ searchParams }: PageProps<'/audit'>) {
  const sp = await searchParams;
  const { supabase, profile } = await requireLevel(1);
  const canEdit = roleLevel(profile?.role) >= 3;
  const all = sp1(sp, 'scope') === 'all';
  const showAcked = sp1(sp, 'acked') === '1';
  const grp = AUDIT_GROUPS.some((g) => g.key === sp1(sp, 'grp')) ? sp1(sp, 'grp') : 'code';
  const check = sp1(sp, 'check') in AUDIT_CHECKS ? sp1(sp, 'check') : '';
  const page = Math.max(1, Number(sp1(sp, 'page')) || 1);

  const href = (o: { grp?: string; check?: string; page?: number; scope?: boolean; acked?: boolean }) => {
    const u = new URLSearchParams();
    const g = o.grp ?? grp;
    u.set('grp', g);
    const c = o.check ?? (o.grp && o.grp !== grp ? '' : check);
    if (c) u.set('check', c);
    if (o.scope ?? all) u.set('scope', 'all');
    if (o.acked ?? showAcked) u.set('acked', '1');
    if (o.page && o.page > 1) u.set('page', String(o.page));
    return `/audit?${u}`;
  };

  // ตรวจนับและดึงรายการพร้อมกัน (แต่ละคำสั่งรันการตรวจทั้งชุดบนฐานข้อมูล)
  let q = supabase.rpc('art_audit', { p_all: all }, { count: 'exact' }).eq('grp', grp).eq('acked', showAcked);
  if (check) q = q.eq('check_key', check);
  const [countsRes, { data, count, error }] = await Promise.all([
    supabase.rpc('art_audit_counts', { p_all: all }),
    q.order('check_key').order('asset_code').order('ref').range((page - 1) * PAGE, page * PAGE - 1),
  ]);
  if (countsRes.error) {
    return (
      <div className="max-w-3xl">
        <PageHeader title="ตรวจสอบความถูกต้องของข้อมูล (Audit)" />
        <p className="card p-5 text-sm text-red-700">
          โหลดผลตรวจไม่สำเร็จ: {countsRes.error.message}
          <br />ถ้ายังไม่ได้รัน migration <code>20261213000600_audit_and_code_format.sql</code> ให้รันใน Supabase SQL Editor ก่อน
        </p>
      </div>
    );
  }
  const counts = (countsRes.data ?? []) as AuditCount[];
  const cnt = (k: { grp?: string; check?: string }) =>
    counts.filter((c) => (!k.grp || c.grp === k.grp) && (!k.check || c.check_key === k.check))
      .reduce((s, c) => s + Number(showAcked ? c.acked_count : c.open_count), 0);
  const rows = (data ?? []) as AuditRow[];
  const pages = Math.max(1, Math.ceil((count ?? 0) / PAGE));
  const checksInGrp = Object.keys(AUDIT_CHECKS).filter((k) => counts.some((c) => c.grp === grp && c.check_key === k));
  const back = href({ page });

  return (
    <div>
      <PageHeader title="ตรวจสอบความถูกต้องของข้อมูล (Audit)"
        sub="ระบบตรวจหาเลขแปลก เลขซ้ำ พิมพ์ผิด วันที่และราคาที่ผิดปกติให้อัตโนมัติทุกครั้งที่เปิดหน้านี้ แก้ข้อมูลแล้วรายการจะหายเอง ถ้าตรวจแล้วข้อมูลถูกต้อง กด &quot;ถูกต้องแล้ว&quot; เพื่อไม่ต้องแจ้งซ้ำ" />
      <Flash sp={sp} />

      <div className="mb-4 flex flex-wrap items-center gap-2 text-sm">
        <span className="text-slate-500">ตรวจ:</span>
        <Link href={href({ scope: false, page: 1 })} className={!all ? 'btn-primary' : 'btn-secondary'}>เฉพาะที่ยังใช้งาน</Link>
        <Link href={href({ scope: true, page: 1 })} className={all ? 'btn-primary' : 'btn-secondary'}>ทั้งหมด (รวมจำหน่ายแล้ว)</Link>
        <span className="ml-4 text-slate-500">แสดง:</span>
        <Link href={href({ acked: false, page: 1 })} className={!showAcked ? 'btn-primary' : 'btn-secondary'}>ที่ต้องตรวจ</Link>
        <Link href={href({ acked: true, page: 1 })} className={showAcked ? 'btn-primary' : 'btn-secondary'}>ที่ยืนยันว่าถูกต้องแล้ว</Link>
      </div>

      <div className="mb-4 grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {AUDIT_GROUPS.map((g) => (
          <Link key={g.key} href={href({ grp: g.key, check: '' })}
            className={`card p-4 hover:border-teal-400 ${g.key === grp ? 'border-teal-600 ring-1 ring-teal-600' : ''}`}>
            <div className="text-sm text-slate-500">{g.label}</div>
            <div className={`text-2xl font-semibold ${cnt({ grp: g.key }) ? 'text-amber-600' : 'text-emerald-600'}`}>{fmtInt(cnt({ grp: g.key }))}</div>
          </Link>
        ))}
      </div>

      <div className="mb-3 flex flex-wrap gap-2 text-sm">
        <Link href={href({ check: '', page: 1 }).replace(/&check=[^&]*/, '')}
          className={`rounded-full border px-3 py-1 ${!check ? 'border-teal-600 bg-teal-50 text-teal-800' : 'border-slate-200 text-slate-600'}`}>
          ทุกหัวข้อ ({fmtInt(cnt({ grp }))})
        </Link>
        {checksInGrp.map((k) => (
          <Link key={k} href={href({ check: k, page: 1 })} title={AUDIT_CHECKS[k].help}
            className={`rounded-full border px-3 py-1 ${check === k ? 'border-teal-600 bg-teal-50 text-teal-800' : 'border-slate-200 text-slate-600'}`}>
            {AUDIT_CHECKS[k].label} ({fmtInt(cnt({ check: k }))})
          </Link>
        ))}
      </div>
      {check && <p className="mb-3 text-sm text-slate-500">{AUDIT_CHECKS[check].help}</p>}
      {error && <p className="mb-3 text-red-600">โหลดข้อมูลไม่สำเร็จ: {error.message}</p>}

      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className={thead}>
            <tr><th className={th}>หัวข้อ</th><th className={th}>หมายเลขครุภัณฑ์</th><th className={th}>ชื่อครุภัณฑ์</th><th className={th}>รายละเอียด</th><th className={th}></th></tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={`${r.check_key}|${r.ref}`} className={tr}>
                <td className={`${td} whitespace-nowrap text-slate-500`}>{AUDIT_CHECKS[r.check_key]?.label ?? r.check_key}</td>
                <td className={`${td} whitespace-nowrap font-mono text-xs`}>
                  {r.asset_id
                    ? <Link className="text-teal-700 hover:underline" href={`/assets/${r.asset_id}`}>{r.asset_code ?? '(ไม่มีหมายเลข)'}</Link>
                    : '-'}
                </td>
                <td className={td}>{r.item}</td>
                <td className={td}>{r.detail}</td>
                <td className={`${td} whitespace-nowrap text-right text-xs`}>
                  <FixLink r={r} all={all} />
                  {canEdit && (
                    <form action={toggleAck} className="ml-3 inline">
                      <input type="hidden" name="check_key" value={r.check_key} />
                      <input type="hidden" name="ref" value={r.ref} />
                      <input type="hidden" name="back" value={back} />
                      {showAcked && <input type="hidden" name="undo" value="1" />}
                      <button className={showAcked ? 'text-slate-500 hover:underline' : 'text-emerald-700 hover:underline'}>
                        {showAcked ? 'ยกเลิก' : 'ถูกต้องแล้ว'}
                      </button>
                    </form>
                  )}
                </td>
              </tr>
            ))}
            {!rows.length && <Empty cols={5} text={showAcked ? 'ยังไม่มีรายการที่ยืนยันว่าถูกต้อง' : 'ไม่พบข้อมูลผิดปกติในหัวข้อนี้'} />}
          </tbody>
        </table>
      </div>
      <Pager page={page} pages={pages} href={(p) => href({ page: p })} />
    </div>
  );
}

/** ลิงก์ไปหน้าที่แก้ข้อมูลได้ */
function FixLink({ r, all }: { r: AuditRow; all: boolean }) {
  const cls = 'text-teal-700 hover:underline';
  if (r.check_key === 'date_bulk') {
    const d = r.ref.slice(5);
    return <Link className={cls} href={`/assets?acquired=${d}${all ? '&status=all' : ''}`}>ดูรายการ</Link>;
  }
  if (r.check_key === 'type_similar') {
    const [a, b] = r.ref.slice(5).split('-');
    return <><Link className={cls} href={`/settings/asset_types?edit=${a}`}>แก้ชื่อที่ 1</Link>{' · '}<Link className={cls} href={`/settings/asset_types?edit=${b}`}>ชื่อที่ 2</Link></>;
  }
  if (r.check_key === 'dup_code' && r.asset_code) {
    return <Link className={cls} href={`/assets?q=${encodeURIComponent(r.asset_code)}&status=all`}>ดูเลขซ้ำ</Link>;
  }
  if (r.asset_id) return <Link className={cls} href={`/assets/${r.asset_id}/edit`}>แก้ไข</Link>;
  return null;
}
