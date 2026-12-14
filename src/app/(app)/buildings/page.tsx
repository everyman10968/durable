import Link from 'next/link';
import { Flash } from '@/components/ui';
import { createClient, getCurrentUser, canWrite } from '@/lib/supabase/server';
import { STATUS_LABEL, STATUS_STYLE, fmtDate, fmtInt, fmtMoney } from '@/lib/format';
import { fiscalYear } from '@/lib/data';

const PAGE_SIZE = 100;

/** ทะเบียนอาคารและสิ่งปลูกสร้าง (แยกจากครุภัณฑ์) */
export default async function BuildingsPage({ searchParams }: PageProps<'/buildings'>) {
  const sp = await searchParams;
  const supabase = await createClient(); // เรียก io() ก่อนอ่านวันที่ปัจจุบัน
  const { profile } = await getCurrentUser();
  const get = (k: string) => (typeof sp[k] === 'string' ? (sp[k] as string) : '');
  const q = get('q').replace(/[,()"\\%]/g, ' ').trim();
  const status = get('status') || 'in_use';
  const fy = get('fy') || 'all';
  const page = Math.max(1, Number(get('page')) || 1);
  const curFy = fiscalYear();

  let query = supabase
    .from('art_asset_register')
    .select('id, asset_code, type_name, brand_model, department_name, location, acquired_on, fiscal_year, acquisition_method_name, funding_source_name, price, book_value, status', { count: 'exact' })
    .eq('is_building', true);
  if (status === 'in_use') query = query.not('status', 'in', '(disposed,transferred_out)');
  else if (status === 'gone') query = query.in('status', ['disposed', 'transferred_out']);
  else if (status !== 'all') query = query.eq('status', status);
  if (fy !== 'all') query = query.eq('fiscal_year', Number(fy));
  if (q) query = query.or([`type_name.ilike.%${q}%`, `asset_code.ilike.%${q}%`, `brand_model.ilike.%${q}%`, `location.ilike.%${q}%`, `department_name.ilike.%${q}%`, `remark.ilike.%${q}%`].join(','));

  // ยอดรวมทั้งชุดที่กรอง (อาคารมีไม่มาก ดึงราคามารวมได้)
  let sumQ = supabase.from('art_asset_register').select('price, book_value').eq('is_building', true);
  if (status === 'in_use') sumQ = sumQ.not('status', 'in', '(disposed,transferred_out)');
  else if (status === 'gone') sumQ = sumQ.in('status', ['disposed', 'transferred_out']);
  else if (status !== 'all') sumQ = sumQ.eq('status', status);
  if (fy !== 'all') sumQ = sumQ.eq('fiscal_year', Number(fy));
  if (q) sumQ = sumQ.or([`type_name.ilike.%${q}%`, `asset_code.ilike.%${q}%`, `brand_model.ilike.%${q}%`, `location.ilike.%${q}%`, `department_name.ilike.%${q}%`, `remark.ilike.%${q}%`].join(','));

  const [{ data: rows, count, error }, { data: sums }] = await Promise.all([
    query.order('fiscal_year', { ascending: false, nullsFirst: false }).order('acquired_on', { ascending: false }).range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1),
    sumQ.limit(5000),
  ]);
  const total = count ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const sumPrice = (sums ?? []).reduce((s, r) => s + Number(r.price ?? 0), 0);
  const sumBook = (sums ?? []).reduce((s, r) => s + Number(r.book_value ?? 0), 0);
  const fyOpts = Array.from({ length: curFy - 2520 + 1 }, (_, i) => curFy - i);
  const link = (p: number) => {
    const u = new URLSearchParams();
    if (q) u.set('q', q);
    if (status !== 'in_use') u.set('status', status);
    if (fy !== 'all') u.set('fy', fy);
    if (p > 1) u.set('page', String(p));
    return `/buildings${u.size ? `?${u}` : ''}`;
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold">อาคารและสิ่งปลูกสร้าง</h1>
        <span className="text-sm text-slate-500">{fmtInt(total)} รายการ · ราคา {fmtMoney(sumPrice)} บาท · มูลค่าสุทธิ {fmtMoney(sumBook)} บาท</span>
        <div className="ml-auto flex gap-2">
          <Link href="/reports/depreciation?kind=building" className="btn-secondary">ค่าเสื่อมราคา</Link>
          {canWrite(profile?.role) && <Link href="/buildings/new" className="btn-primary">+ เพิ่มอาคาร/สิ่งปลูกสร้าง</Link>}
        </div>
      </div>

      <Flash sp={sp} />
      <form className="card grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4" action="/buildings">
        <input className="input lg:col-span-2" name="q" defaultValue={q} placeholder="ค้นหา: ชื่อ, เลขทะเบียน, แบบแปลน, สถานที่…" />
        <select className="input" name="fy" defaultValue={fy} aria-label="ปีงบประมาณ">
          <option value="all">ทุกปีงบประมาณ</option>
          {fyOpts.map((y) => <option key={y} value={y}>ปีงบ {y}</option>)}
        </select>
        <select className="input" name="status" defaultValue={status} aria-label="สถานะ">
          <option value="in_use">ยังใช้งาน</option>
          <option value="all">ทั้งหมด</option>
          <option value="gone">จำหน่าย/รื้อถอนแล้ว</option>
        </select>
        <div className="flex gap-2 lg:col-start-4">
          <button className="btn-primary flex-1">ค้นหา</button>
          <Link href="/buildings" className="btn-secondary">ล้าง</Link>
        </div>
      </form>

      {error && <p className="text-red-600">โหลดข้อมูลไม่สำเร็จ: {error.message} (ตรวจว่ารัน migration 20261213001000_buildings.sql แล้ว)</p>}

      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-left text-slate-600">
            <tr>
              <th className="px-3 py-2.5 font-medium">ชื่ออาคาร/สิ่งปลูกสร้าง</th>
              <th className="px-3 py-2.5 font-medium">ปีงบ</th>
              <th className="px-3 py-2.5 font-medium">วิธีได้มา</th>
              <th className="px-3 py-2.5 font-medium">แหล่งเงิน</th>
              <th className="px-3 py-2.5 font-medium">ฝ่าย/สถานที่</th>
              <th className="px-3 py-2.5 text-right font-medium">ราคา (บาท)</th>
              <th className="px-3 py-2.5 text-right font-medium">มูลค่าสุทธิ</th>
              <th className="px-3 py-2.5 font-medium">สถานะ</th>
            </tr>
          </thead>
          <tbody>
            {rows?.map((r) => (
              <tr key={r.id} className="border-t border-slate-100 hover:bg-teal-50/40">
                <td className="px-3 py-2">
                  <Link href={`/assets/${r.id}`} className="font-medium text-teal-700 hover:underline">{r.type_name ?? '(ไม่ระบุชื่อ)'}</Link>
                  {(r.asset_code || r.brand_model) && <div className="text-xs text-slate-400">{[r.asset_code, r.brand_model].filter(Boolean).join(' · ')}</div>}
                </td>
                <td className="whitespace-nowrap px-3 py-2 tabular-nums">
                  {r.fiscal_year ?? '-'}
                  {r.acquired_on && <div className="text-xs text-slate-400">{fmtDate(r.acquired_on)}</div>}
                </td>
                <td className="px-3 py-2">{r.acquisition_method_name ?? '-'}</td>
                <td className="px-3 py-2">{r.funding_source_name ?? '-'}</td>
                <td className="px-3 py-2">
                  {r.department_name ?? '-'}
                  {r.location && <div className="text-xs text-slate-400">{r.location}</div>}
                </td>
                <td className="px-3 py-2 text-right tabular-nums">{fmtMoney(r.price)}</td>
                <td className="px-3 py-2 text-right tabular-nums text-slate-500">{fmtMoney(r.book_value)}</td>
                <td className="px-3 py-2"><span className={`badge ${STATUS_STYLE[r.status]}`}>{STATUS_LABEL[r.status]}</span></td>
              </tr>
            ))}
            {rows?.length === 0 && <tr><td colSpan={8} className="px-3 py-10 text-center text-slate-400">ไม่พบข้อมูล</td></tr>}
          </tbody>
        </table>
      </div>

      {pages > 1 && (
        <div className="flex items-center justify-center gap-2 text-sm">
          {page > 1 && <Link className="btn-secondary" href={link(page - 1)}>‹ ก่อนหน้า</Link>}
          <span className="text-slate-500">หน้า {page} / {pages}</span>
          {page < pages && <Link className="btn-secondary" href={link(page + 1)}>ถัดไป ›</Link>}
        </div>
      )}
    </div>
  );
}
