import Link from 'next/link';
import { Flash } from '@/components/ui';
import SearchSelect from '@/components/search-select';
import { createClient, getCurrentUser, canWrite } from '@/lib/supabase/server';
import { STATUS_LABEL, STATUS_STYLE, fmtDate, fmtInt, fmtMoney } from '@/lib/format';
import { fiscalYear, normCode } from '@/lib/data';

const PAGE_SIZE = 50;

export default async function AssetsPage({ searchParams }: PageProps<'/assets'>) {
  const sp = await searchParams;
  const supabase = await createClient(); // เรียก io() ก่อนอ่านวันที่ปัจจุบัน
  const { profile } = await getCurrentUser();
  const get = (k: string) => (typeof sp[k] === 'string' ? (sp[k] as string) : '');
  const q = get('q').replace(/[,()"\\%]/g, ' ').trim();
  const issues = get('issues') === '1';
  const acquired = /^\d{4}-\d{2}-\d{2}$/.test(get('acquired')) ? get('acquired') : '';
  // หน้าข้อมูลที่ต้องตรวจแก้แสดงทุกสถานะ (รวมที่จำหน่ายแล้ว) ให้ตรงกับตัวเลขบน Dashboard
  const status = get('status') || (issues ? 'all' : 'in_use');
  const category = get('category');
  const department = get('department'); // ไม่มีในตัวกรองแล้ว แต่ลิงก์จากหน้าอื่นยังส่งมาได้
  const vendor = get('vendor'); // ตัวกรองผู้ขาย (หน้าตั้งค่าผู้ขายก็ลิงก์มา)
  const method = get('method');
  const fund = get('fund');
  const curFy = fiscalYear();
  // ปีงบเริ่มต้น = ปีปัจจุบัน ยกเว้นเมื่อค้นหา/ดูข้อมูลที่ต้องตรวจแก้/มาจากลิงก์เฉพาะ ให้ดูทุกปี
  const fyParam = get('fy');
  const fy = fyParam || (q || issues || department || vendor || acquired ? 'all' : String(curFy));
  const page = Math.max(1, Number(get('page')) || 1);


  let query = supabase
    .from('art_asset_register')
    .select('id, register_no, asset_code, type_name, category_name, department_name, location, acquired_on, fiscal_year, acquisition_method_name, funding_source_name, price, status, data_issues, plate_no', { count: 'exact' })
    .eq('is_building', false); // อาคาร/สิ่งปลูกสร้างอยู่เมนูของตัวเอง

  if (status === 'in_use') query = query.not('status', 'in', '(disposed,transferred_out)');
  else if (status === 'gone') query = query.in('status', ['disposed', 'transferred_out']);
  else if (status !== 'all') query = query.eq('status', status);
  if (category) query = query.eq('category_id', Number(category));
  if (department) query = query.eq('department_id', Number(department));
  if (vendor) query = vendor === 'none' ? query.is('vendor_id', null) : query.eq('vendor_id', Number(vendor));
  if (method) query = method === 'none' ? query.is('acquisition_method_id', null) : query.eq('acquisition_method_id', Number(method));
  if (fund) query = fund === 'none' ? query.is('funding_source_id', null) : query.eq('funding_source_id', Number(fund));
  if (fy === 'none') query = query.is('fiscal_year', null);
  else if (fy !== 'all') query = query.eq('fiscal_year', Number(fy));
  if (issues) query = query.neq('data_issues', '{}');
  if (acquired) query = query.eq('acquired_on', acquired);
  if (q) {
    const ors = [`type_name.ilike.%${q}%`, `asset_code.ilike.%${normCode(q)}%`, `plate_no.ilike.%${q}%`, `location.ilike.%${q}%`,
      `responsible_person.ilike.%${q}%`, `remark.ilike.%${q}%`, `department_name.ilike.%${q}%`];
    if (/^\d{1,9}$/.test(q)) ors.push(`register_no.eq.${q}`); // เลขเดิมจากระบบ Access
    query = query.or(ors.join(','));
  }

  const [{ data: rows, count, error }, { data: cats }, { data: methods }, { data: funds }, { data: dept }, { data: vendors }] = await Promise.all([
    query.order('register_no', { ascending: false }).range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1),
    supabase.from('art_categories').select('id, name').order('name'),
    supabase.from('art_acquisition_methods').select('id, name').order('name'),
    supabase.from('art_funding_sources').select('id, name').order('name'),
    department ? supabase.from('art_departments').select('name').eq('id', Number(department)).maybeSingle() : Promise.resolve({ data: null }),
    supabase.from('art_vendors').select('id, name').order('name'),
  ]);
  const fyOptions = Array.from({ length: curFy - 2520 + 1 }, (_, i) => curFy - i);

  const total = count ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const link = (p: number) => {
    const u = new URLSearchParams();
    if (q) u.set('q', q);
    if (status !== 'in_use') u.set('status', status);
    if (category) u.set('category', category);
    if (department) u.set('department', department);
    if (vendor) u.set('vendor', vendor);
    if (method) u.set('method', method);
    if (fund) u.set('fund', fund);
    if (fyParam) u.set('fy', fyParam);
    if (issues) u.set('issues', '1');
    if (acquired) u.set('acquired', acquired);
    if (p > 1) u.set('page', String(p));
    return `/assets${u.size ? `?${u}` : ''}`;
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold">{issues ? 'ข้อมูลที่ต้องตรวจแก้' : 'ทะเบียนครุภัณฑ์'}</h1>
        <span className="text-sm text-slate-500">{fmtInt(total)} รายการ{fy !== 'all' && ` · ปีงบประมาณ ${fy === 'none' ? 'ไม่ระบุ' : fy}`}{acquired && ` · ได้มาวันที่ ${fmtDate(acquired)}`}{dept?.name && ` · ${dept.name}`}</span>
        {canWrite(profile?.role) && <Link href="/assets/new" className="btn-primary ml-auto">+ เพิ่มครุภัณฑ์</Link>}
      </div>

      <Flash sp={sp} />
      <form className="card grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4" action="/assets">
        <input className="input lg:col-span-2" name="q" defaultValue={q} placeholder="ค้นหา: ชื่อ, หมายเลขครุภัณฑ์, เลขเดิม, ทะเบียนรถ, สถานที่…" />
        <select className="input" name="fy" defaultValue={fy} aria-label="ปีงบประมาณ">
          <option value="all">ทุกปีงบประมาณ</option>
          {fyOptions.map((y) => <option key={y} value={y}>ปีงบ {y}{y === curFy ? ' (ปัจจุบัน)' : ''}</option>)}
          <option value="none">ไม่ระบุปีงบ</option>
        </select>
        <select className="input" name="status" defaultValue={status}>
          <option value="in_use">ยังใช้งาน (ทุกสถานะ)</option>
          <option value="all">ทั้งหมด</option>
          <option value="gone">จำหน่าย/โอนออกแล้ว</option>
          {Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <select className="input" name="category" defaultValue={category}>
          <option value="">ทุกหมวด</option>
          {cats?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <select className="input" name="method" defaultValue={method} aria-label="วิธีได้มา">
          <option value="">ทุกวิธีได้มา</option>
          {methods?.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          <option value="none">ไม่ระบุวิธีได้มา</option>
        </select>
        <select className="input" name="fund" defaultValue={fund} aria-label="แหล่งเงิน">
          <option value="">ทุกแหล่งเงิน</option>
          {funds?.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          <option value="none">ไม่ระบุแหล่งเงิน</option>
        </select>
        <SearchSelect name="vendor" ariaLabel="ผู้ขาย" defaultValue={vendor} options={vendors ?? []} placeholder="พิมพ์ชื่อผู้ขาย…"
          extra={[{ id: '', name: 'ทุกผู้ขาย' }, { id: 'none', name: 'ไม่ระบุผู้ขาย' }]} />
        <div className="flex gap-2 lg:col-start-4">
          {issues && <input type="hidden" name="issues" value="1" />}
          {acquired && <input type="hidden" name="acquired" value={acquired} />}
          {department && <input type="hidden" name="department" value={department} />}
          <button className="btn-primary flex-1">ค้นหา</button>
          <Link href={issues ? '/assets?issues=1' : '/assets'} className="btn-secondary">ล้าง</Link>
        </div>
      </form>

      {error && <p className="text-red-600">โหลดข้อมูลไม่สำเร็จ: {error.message}</p>}

      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-left text-slate-600">
            <tr>
              <th className="px-3 py-2.5 font-medium">หมายเลขครุภัณฑ์</th>
              <th className="px-3 py-2.5 font-medium">ชื่อครุภัณฑ์</th>
              <th className="px-3 py-2.5 font-medium">ปีงบ</th>
              <th className="px-3 py-2.5 font-medium">วิธีได้มา</th>
              <th className="px-3 py-2.5 font-medium">แหล่งเงิน</th>
              <th className="px-3 py-2.5 font-medium">ฝ่าย/งาน</th>
              <th className="px-3 py-2.5 text-right font-medium">ราคา (บาท)</th>
              <th className="px-3 py-2.5 font-medium">สถานะ</th>
            </tr>
          </thead>
          <tbody>
            {rows?.map((r) => (
              <tr key={r.id} className="border-t border-slate-100 hover:bg-teal-50/40">
                <td className="whitespace-nowrap px-3 py-2">
                  <Link href={`/assets/${r.id}`} className="font-mono text-xs font-medium text-teal-700 hover:underline">{r.asset_code ?? '(ไม่มีหมายเลข)'}</Link>
                  {r.plate_no && <div className="text-xs text-slate-400">{r.plate_no}</div>}
                </td>
                <td className="px-3 py-2">
                  <Link href={`/assets/${r.id}`} className="hover:underline">{r.type_name ?? '(ไม่ระบุประเภท)'}</Link>
                  <div className="text-xs text-slate-400">{r.category_name}</div>
                  {r.data_issues?.length > 0 && (
                    <div className="mt-0.5 text-xs text-amber-600">⚠ {r.data_issues.join(', ')}</div>
                  )}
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
                <td className="px-3 py-2"><span className={`badge ${STATUS_STYLE[r.status]}`}>{STATUS_LABEL[r.status]}</span></td>
              </tr>
            ))}
            {rows?.length === 0 && (
              <tr><td colSpan={8} className="px-3 py-10 text-center text-slate-400">ไม่พบข้อมูล</td></tr>
            )}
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
