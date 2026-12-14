import Link from 'next/link';
import { notFound } from 'next/navigation';
import { canWrite, getCurrentUser } from '@/lib/supabase/server';
import { STATUS_LABEL, STATUS_STYLE, fmtDate, fmtMoney } from '@/lib/format';
import { Flash } from '@/components/ui';
import AdminDelete from '@/components/admin-delete';
import ConfirmButton from '@/components/confirm-button';
import { deleteAsset } from '../actions';

const MAINT_STATUS: Record<string, string> = {
  reported: 'แจ้งซ่อม', assessing: 'ประเมิน', in_progress: 'กำลังซ่อม', sent_out: 'ส่งซ่อมภายนอก', done: 'เสร็จ', cannot_repair: 'ซ่อมไม่ได้',
};
const DISPOSAL: Record<string, string> = {
  sale_auction: 'ขายทอดตลาด', sale_specific: 'ขายโดยวิธีเฉพาะเจาะจง', exchange: 'แลกเปลี่ยน', transfer: 'โอน', destroy: 'แปรสภาพ/ทำลาย', write_off: 'จำหน่ายเป็นสูญ',
};

export default async function AssetDetail({ params, searchParams }: PageProps<'/assets/[id]'>) {
  const { id } = await params;
  const sp = await searchParams;
  const assetId = Number(id);
  if (!Number.isInteger(assetId)) notFound();
  const { supabase, profile } = await getCurrentUser();

  const [{ data: a }, { data: maint }, { data: moves }, { data: disp }] = await Promise.all([
    supabase.from('art_asset_register').select('*, acquisition_methods:art_acquisition_methods(name), funding_sources:art_funding_sources(name), vendors:art_vendors(name)').eq('id', assetId).maybeSingle(),
    supabase.from('art_maintenance_records').select('*, vendors:art_vendors(name)').eq('asset_id', assetId).order('reported_on', { ascending: false }),
    supabase.from('art_asset_movements').select('*, from:art_departments!art_asset_movements_from_department_id_fkey(name), to:art_departments!art_asset_movements_to_department_id_fkey(name)').eq('asset_id', assetId).order('moved_on', { ascending: false }),
    supabase.from('art_disposals').select('*').eq('asset_id', assetId),
  ]);
  if (!a) notFound();

  const maintTotal = (maint ?? []).reduce((s, m) => s + Number(m.cost ?? 0), 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start gap-3">
        <div>
          {a.is_building
            ? <Link href="/buildings" className="text-sm text-teal-700 hover:underline">‹ อาคารและสิ่งปลูกสร้าง</Link>
            : <Link href="/assets" className="text-sm text-teal-700 hover:underline">‹ ทะเบียนครุภัณฑ์</Link>}
          <h1 className="mt-1 text-2xl font-semibold">{a.type_name ?? '(ไม่ระบุประเภท)'}</h1>
          <p className="text-sm text-slate-500">
            <span className="font-mono font-medium text-slate-700">{a.asset_code ?? (a.is_building ? '(ไม่มีเลขทะเบียน)' : '(ไม่มีหมายเลข)')}</span> · {a.category_name ?? 'ไม่ระบุหมวด'}
          </p>
        </div>
        <span className={`badge mt-7 ${STATUS_STYLE[a.status]}`}>{STATUS_LABEL[a.status]}</span>
        {canWrite(profile?.role) && (
          <div className="ml-auto flex flex-wrap gap-2 print:hidden">
            <Link href={`/maintenance/new?asset=${a.id}`} className="btn-secondary">แจ้งซ่อม</Link>
            {!['disposed', 'transferred_out'].includes(a.status) && (
              <Link href={`/assets/${a.id}/transfer`} className="btn-secondary">โอนย้าย/เปลี่ยนผู้รับผิดชอบ</Link>
            )}
            <Link href={`/reports/asset-card?id=${a.id}`} className="btn-secondary">พิมพ์ทะเบียน</Link>
            <Link href={`/assets/${a.id}/edit`} className="btn-primary">แก้ไข</Link>
            {profile?.role === 'admin' && (
              <form action={deleteAsset}>
                <input type="hidden" name="id" value={a.id} />
                <ConfirmButton className="btn-secondary text-red-600" message={`ลบ ${a.asset_code ?? a.type_name ?? 'รายการนี้'} ออกจากทะเบียน? ใช้กับรายการที่บันทึกผิดเท่านั้น กู้คืนไม่ได้ (ถ้าเลิกใช้ให้ทำเรื่องจำหน่าย)`}>ลบ</ConfirmButton>
              </form>
            )}
          </div>
        )}
      </div>

      <Flash sp={sp} />
      {a.data_issues?.length > 0 && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
          ⚠ ข้อมูลที่ต้องตรวจแก้: {a.data_issues.join(', ')}
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-3">
        <section className="card p-5 lg:col-span-2">
          <h2 className="font-semibold">รายละเอียด</h2>
          <dl className="mt-3 grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
            <Item k="วันที่ได้มา" v={fmtDate(a.acquired_on)} />
            <Item k="ปีงบประมาณ (พ.ศ.)" v={a.fiscal_year ?? a.acquired_fiscal_year} />
            <Item k="ราคาต่อหน่วย" v={`${fmtMoney(a.price)} บาท`} />
            <Item k="วิธีได้มา" v={a.acquisition_methods?.name} />
            <Item k="แหล่งเงิน" v={a.funding_sources?.name} />
            <Item k="ข้อความเดิม (วิธีได้มา)" v={a.acquisition_text} />
            <Item k="ผู้ขาย" v={a.vendors?.name} />
            <Item k="หลักฐาน" v={a.document_ref} />
            <Item k="เลขที่เอกสาร" v={a.document_no} />
            {a.is_building ? <Item k="แบบแปลน/พื้นที่" v={a.brand_model} /> : <>
            <Item k="ยี่ห้อ/รุ่น" v={a.brand_model} />
            <Item k="S/N" v={a.serial_no} />
            <Item k="ทะเบียนรถ" v={a.plate_no} />
            </>}
            <Item k={a.is_building ? 'ประกันผลงานถึง' : 'รับประกันถึง'} v={fmtDate(a.warranty_until)} />
            <Item k="ฝ่าย/งาน" v={a.department_name} />
            <Item k="สถานที่ตั้ง" v={a.location} />
            <Item k="ผู้รับผิดชอบ" v={a.responsible_person} />
            <Item k="วันที่จำหน่าย" v={fmtDate(a.disposed_on)} />
            <Item k="การเปลี่ยนแปลง (เดิม)" v={a.change_note} />
            <Item k="หมายเหตุ" v={a.remark} />
          </dl>
        </section>

        <section className="card p-5">
          <h2 className="font-semibold">ค่าเสื่อมราคา (เส้นตรง)</h2>
          <dl className="mt-3 space-y-3 text-sm">
            <Item k="อายุการใช้งาน" v={a.useful_life_years ? `${Number(a.useful_life_years)} ปี` : 'ไม่คิดค่าเสื่อม'} />
            <Item k="ค่าเสื่อมต่อปี" v={a.annual_depreciation != null ? `${fmtMoney(a.annual_depreciation)} บาท` : '-'} />
            <Item k="ค่าเสื่อมสะสม" v={a.accumulated_depreciation != null ? `${fmtMoney(a.accumulated_depreciation)} บาท` : '-'} />
            <Item k="มูลค่าคงเหลือ" v={a.book_value != null ? `${fmtMoney(a.book_value)} บาท` : '-'} />
          </dl>
          <p className="mt-3 text-xs text-slate-400">คำนวณถึงวันนี้ ไม่หักราคาซาก ครุภัณฑ์ต่ำกว่าเกณฑ์ไม่คิดค่าเสื่อม</p>
        </section>
      </div>

      <section className="card p-5">
        <h2 className="font-semibold">ประวัติซ่อมบำรุง <span className="text-sm font-normal text-slate-500">({maint?.length ?? 0} ครั้ง, รวม {fmtMoney(maintTotal)} บาท)</span></h2>
        {maint?.length ? (
          <table className="mt-3 w-full text-sm">
            <thead className="text-left text-slate-500"><tr><th className="py-1.5 font-medium">วันที่</th><th className="font-medium">รายการ</th><th className="font-medium">ร้าน/ผู้ซ่อม</th><th className="text-right font-medium">ค่าใช้จ่าย</th><th className="font-medium">สถานะ</th></tr></thead>
            <tbody>
              {maint.map((m) => (
                <tr key={m.id} className="border-t border-slate-100">
                  <td className="py-1.5 whitespace-nowrap">{fmtDate(m.reported_on)}</td>
                  <td>{[m.symptom, m.action_taken].filter(Boolean).join(' → ') || '-'}{m.quantity ? ` (${m.quantity} ${m.unit ?? ''})` : ''}</td>
                  <td>{m.vendors?.name ?? m.technician ?? '-'}</td>
                  <td className="text-right tabular-nums">{fmtMoney(m.cost)}</td>
                  <td>{MAINT_STATUS[m.status]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <p className="mt-2 text-sm text-slate-400">ยังไม่มีประวัติ</p>}
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="card p-5">
          <h2 className="font-semibold">ประวัติโอนย้าย/เปลี่ยนผู้รับผิดชอบ</h2>
          {moves?.length ? (
            <ul className="mt-3 space-y-2 text-sm">
              {moves.map((m) => (
                <li key={m.id} className="border-t border-slate-100 pt-2">
                  <span className="text-slate-500">{fmtDate(m.moved_on)}</span>{' '}
                  {m.from?.name ?? '-'} → {m.to?.name ?? '-'}
                  {(m.from_person || m.to_person) && <span className="text-slate-500"> ({m.from_person ?? '-'} → {m.to_person ?? '-'})</span>}
                  {m.note && <div className="text-xs text-slate-400">{m.note}</div>}
                  {profile?.role === 'admin' && <AdminDelete kind="movement" id={m.id} back={`/assets/${a.id}`} message="ลบประวัติโอนย้ายนี้? (ไม่เปลี่ยนฝ่าย/ผู้รับผิดชอบปัจจุบัน)" />}
                </li>
              ))}
            </ul>
          ) : <p className="mt-2 text-sm text-slate-400">ยังไม่มีประวัติ</p>}
        </section>
        <section className="card p-5">
          <h2 className="font-semibold">การจำหน่าย</h2>
          {disp?.length ? (
            <ul className="mt-3 space-y-2 text-sm">
              {disp.map((d) => (
                <li key={d.id}>
                  {DISPOSAL[d.method]} · {fmtDate(d.disposed_on)}
                  {d.approved_doc_no && <> · หนังสืออนุมัติ {d.approved_doc_no}</>}
                  {d.note && <div className="text-xs text-slate-400">{d.note}</div>}
                </li>
              ))}
            </ul>
          ) : <p className="mt-2 text-sm text-slate-400">-</p>}
        </section>
      </div>
    </div>
  );
}

function Item({ k, v }: { k: string; v?: string | number | null }) {
  return (
    <div>
      <dt className="text-slate-500">{k}</dt>
      <dd className="mt-0.5">{v === null || v === undefined || v === '' ? '-' : v}</dd>
    </div>
  );
}
