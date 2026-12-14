import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { STATUS_LABEL, fmtInt, fmtMillion, fmtMoney } from '@/lib/format';
import { fiscalYear } from '@/lib/data';
import FySelect from '@/components/fy-select';

type Row = { name: string; n: number; value: number };
type FyRow = { fy: number; n: number; value: number };
type Stats = {
  total: number;
  in_use: number;
  in_use_value: number;
  acquired: number;
  acquired_value: number;
  disposed: number;
  disposed_value: number;
  disposed_no_date: number;
  issues: number;
  open_repairs: number;
  repairs: number;
  by_status: { status: string; n: number; value: number }[];
  by_category: Row[];
  by_department: Row[];
  by_fiscal_year: FyRow[];
  disposed_by_fiscal_year: FyRow[];
  buildings?: { in_use: number; in_use_value: number; acquired: number; acquired_value: number; by_fiscal_year: FyRow[] };
};

export default async function Dashboard({ searchParams }: PageProps<'/'>) {
  const sp = await searchParams;
  const supabase = await createClient(); // เรียก io() ก่อนอ่านวันที่ปัจจุบัน
  const curFy = fiscalYear();
  const raw = typeof sp.fy === 'string' ? sp.fy : '';
  // ค่าเริ่มต้น = ปีงบปัจจุบัน, fy=all = ทั้งหมด
  const fy = raw === 'all' ? null : Number(raw) || curFy;
  const { data, error } = await supabase.rpc('art_dashboard_stats', { p_fy: fy });
  if (error) {
    return (
      <p className="text-red-600">
        โหลดข้อมูลไม่สำเร็จ: {error.message}
        <br />ถ้ายังไม่ได้รัน migration <code>20261213001000_buildings.sql</code> ให้รันใน Supabase SQL Editor ก่อน
      </p>
    );
  }
  const s = data as Stats;
  const maxCat = Math.max(1, ...s.by_category.map((c) => Number(c.value)));
  const years = Array.from({ length: curFy - 2520 + 1 }, (_, i) => curFy - i);
  const fyLabel = fy ? `ปีงบ ${fy}` : 'ทุกปีงบ';
  const fyQs = fy ? `fy=${fy}` : 'fy=all';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold">ภาพรวมครุภัณฑ์</h1>
        <div className="ml-auto"><FySelect value={fy ? String(fy) : 'all'} years={years} current={curFy} basePath="/" /></div>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <Stat label="ครุภัณฑ์ที่ยังใช้งาน" value={`${fmtInt(s.in_use)} รายการ`} sub={`มูลค่า ${fmtMillion(s.in_use_value)} บาท (ณ ปัจจุบัน)`} href="/assets?fy=all" />
        <Stat label={`ได้มา ${fyLabel}`} value={`${fmtInt(s.acquired)} รายการ`} sub={`มูลค่า ${fmtMillion(s.acquired_value)} บาท`} href={`/assets?${fyQs}&status=all`} />
        <Stat label={`จำหน่าย/โอนออก ${fyLabel}`} value={`${fmtInt(s.disposed)} รายการ`} sub={`มูลค่าเมื่อได้มา ${fmtMillion(s.disposed_value)} บาท`}
          href={fy ? `/disposals?tab=history&fy=${fy}` : '/assets?status=gone&fy=all'} />
        <Stat label={`งานซ่อม ${fyLabel}`} value={`${fmtInt(s.repairs)} งาน`} sub={`ค้างอยู่ตอนนี้ ${fmtInt(s.open_repairs)} งาน`} href={`/maintenance?status=all${fy ? `&fy=${fy}` : ''}`} />
        <Stat label="ข้อมูลที่ต้องตรวจแก้" value={`${fmtInt(s.issues)} รายการ`} sub="เลขซ้ำ/ไม่มีเลข/วันที่หรือราคาไม่ครบ" href="/assets?issues=1" warn={s.issues > 0} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card p-5">
          <h2 className="font-semibold">การได้มาตามปีงบประมาณ (10 ปีล่าสุด)</h2>
          <FyBars data={s.by_fiscal_year} selected={fy} metric="value" color="bg-teal-600" />
          <p className="mt-2 text-xs text-slate-400">หน่วย: ล้านบาท · คลิกแท่งเพื่อดูปีนั้น</p>
        </section>

        <section className="card p-5">
          <h2 className="font-semibold">การจำหน่าย/โอนออกตามปีงบประมาณ (10 ปีล่าสุด)</h2>
          <FyBars data={s.disposed_by_fiscal_year} selected={fy} metric="n" color="bg-rose-500" />
          <p className="mt-2 text-xs text-slate-400">
            หน่วย: รายการ · คิดจากวันที่จำหน่าย
            {s.disposed_no_date > 0 && <> · ไม่นับ {fmtInt(s.disposed_no_date)} รายการที่ไม่มีวันที่จำหน่าย (ข้อมูลเดิม)</>}
          </p>
        </section>

        <section className="card p-5">
          <h2 className="font-semibold">มูลค่าครุภัณฑ์ที่ใช้งานตามหมวด {fy && <span className="font-normal text-slate-500">(ได้มาในปีงบ {fy})</span>}</h2>
          <ul className="mt-4 space-y-2.5">
            {s.by_category.map((c) => (
              <li key={c.name} className="text-sm">
                <div className="flex justify-between gap-3">
                  <span>{c.name} <span className="text-slate-400">({fmtInt(c.n)})</span></span>
                  <span className="tabular-nums text-slate-600">{fmtMoney(c.value)}</span>
                </div>
                <div className="mt-1 h-1.5 rounded-full bg-slate-100">
                  <div className="h-1.5 rounded-full bg-teal-600" style={{ width: `${(Number(c.value) / maxCat) * 100}%` }} />
                </div>
              </li>
            ))}
            {!s.by_category.length && <li className="text-sm text-slate-400">ไม่มีข้อมูล</li>}
          </ul>
        </section>

        <div className="space-y-6">
          <section className="card p-5">
            <h2 className="font-semibold">ฝ่าย/งานที่มีครุภัณฑ์มากที่สุด {fy && <span className="font-normal text-slate-500">(ได้มาในปีงบ {fy})</span>}</h2>
            <table className="mt-3 w-full text-sm">
              <tbody>
                {s.by_department.map((d) => (
                  <tr key={d.name} className="border-t border-slate-100">
                    <td className="py-1.5">{d.name}</td>
                    <td className="py-1.5 text-right tabular-nums">{fmtInt(d.n)}</td>
                    <td className="py-1.5 text-right tabular-nums text-slate-500">{fmtMoney(d.value)}</td>
                  </tr>
                ))}
                {!s.by_department.length && <tr><td className="py-1.5 text-slate-400">ไม่มีข้อมูล</td></tr>}
              </tbody>
            </table>
          </section>

          <section className="card p-5">
            <h2 className="font-semibold">สถานะครุภัณฑ์ {fy && <span className="font-normal text-slate-500">(ได้มาในปีงบ {fy})</span>}</h2>
            <table className="mt-3 w-full text-sm">
              <tbody>
                {s.by_status.map((r) => (
                  <tr key={r.status} className="border-t border-slate-100">
                    <td className="py-1.5">
                      <Link className="hover:underline" href={`/assets?status=${r.status}&${fyQs}`}>{STATUS_LABEL[r.status] ?? r.status}</Link>
                    </td>
                    <td className="py-1.5 text-right tabular-nums">{fmtInt(r.n)}</td>
                    <td className="py-1.5 text-right tabular-nums text-slate-500">{fmtMoney(r.value)}</td>
                  </tr>
                ))}
                {!s.by_status.length && <tr><td className="py-1.5 text-slate-400">ไม่มีข้อมูล</td></tr>}
              </tbody>
            </table>
          </section>
        </div>
      </div>

      {s.buildings && (
        <section className="card p-5">
          <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1">
            <h2 className="font-semibold">อาคารและสิ่งปลูกสร้าง</h2>
            <Link href="/buildings" className="text-sm text-teal-700 hover:underline">
              ใช้งาน {fmtInt(s.buildings.in_use)} รายการ · {fmtMillion(s.buildings.in_use_value)} บาท
            </Link>
            <Link href={`/buildings?fy=${fy ?? 'all'}&status=all`} className="text-sm text-teal-700 hover:underline">
              ได้มา{fy ? `ในปีงบ ${fy}` : 'ทั้งหมด'} {fmtInt(s.buildings.acquired)} รายการ · {fmtMillion(s.buildings.acquired_value)} บาท
            </Link>
          </div>
          <FyBars data={s.buildings.by_fiscal_year} selected={fy} metric="value" color="bg-amber-500" />
          <p className="mt-2 text-xs text-slate-400">การก่อสร้าง/ปรับปรุงตามปีงบประมาณ 10 ปีล่าสุด · หน่วย: ล้านบาท · ไม่รวมในตัวเลขครุภัณฑ์ด้านบน</p>
        </section>
      )}
    </div>
  );
}

/** แผนภูมิแท่งรายปีงบ 10 ปีล่าสุด (ปีที่ไม่มีข้อมูลแสดงเป็น 0) คลิกแท่งเพื่อเลือกปีนั้น */
function FyBars({ data, selected, metric, color }: { data: FyRow[]; selected: number | null; metric: 'n' | 'value'; color: string }) {
  const cur = fiscalYear();
  const years = Array.from({ length: 10 }, (_, i) => cur - 9 + i);
  const by = new Map(data.map((d) => [Number(d.fy), d]));
  const val = (y: number) => Number(by.get(y)?.[metric] ?? 0);
  const max = Math.max(1, ...years.map(val));
  return (
    <div className="mt-4 flex h-56 items-end gap-2">
      {years.map((y) => {
        const d = by.get(y);
        const v = val(y);
        const dim = selected !== null && selected !== y;
        return (
          <Link key={y} href={y === cur ? '/' : `/?fy=${y}`} className="flex flex-1 flex-col items-center gap-1"
            title={`ปีงบ ${y}: ${fmtInt(Number(d?.n ?? 0))} รายการ, ${fmtMoney(Number(d?.value ?? 0))} บาท`}>
            <span className="text-[10px] tabular-nums text-slate-500">{metric === 'value' ? (v / 1e6).toFixed(1) : fmtInt(v)}</span>
            <div className={`w-full rounded-t ${color} ${dim ? 'opacity-35' : ''}`} style={{ height: `${Math.max(v ? 2 : 0, (v / max) * 180)}px` }} />
            <span className={`text-xs ${selected === y ? 'font-semibold text-slate-800' : 'text-slate-500'}`}>{String(y).slice(2)}</span>
          </Link>
        );
      })}
    </div>
  );
}

function Stat({ label, value, sub, href, warn }: { label: string; value: string; sub: string; href?: string; warn?: boolean }) {
  const body = (
    <div className={`card h-full p-4 ${href ? 'hover:border-teal-300' : ''}`}>
      <p className="text-sm text-slate-500">{label}</p>
      <p className={`mt-1 text-2xl font-semibold ${warn ? 'text-amber-600' : ''}`}>{value}</p>
      <p className="mt-0.5 text-xs text-slate-400">{sub}</p>
    </div>
  );
  return href ? <Link href={href}>{body}</Link> : body;
}
