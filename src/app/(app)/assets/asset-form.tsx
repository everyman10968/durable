'use client';

import { useActionState, useState, useTransition } from 'react';
import { keepForm } from '@/lib/keep-form';
import Link from 'next/link';
import { nextSeq, saveAsset } from './actions';
import { STATUS_LABEL } from '@/lib/format';
import { BUILDING_CATEGORY, buildAssetCode } from '@/lib/data';
import TypePicker from '@/components/type-picker';
import SearchSelect from '@/components/search-select';
import FiscalYearInput from '@/components/fiscal-year-input';

type Opt = { id: number; name: string; code?: string | null; category_id?: number | null };
export type AssetFormOptions = {
  types: Opt[];
  categories: Opt[];
  departments: Opt[];
  methods: Opt[];
  funds: Opt[];
  vendors: Opt[];
  pattern: string;
};
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Asset = Record<string, any>;

/** building = อาคาร/สิ่งปลูกสร้าง: พิมพ์ชื่อเอง, เลขทะเบียนกรอกเอง, ไม่มียี่ห้อ/S/N */
export default function AssetForm({ asset, options, building: asBuilding }: { asset?: Asset; options: AssetFormOptions; building?: boolean }) {
  const [state, action, pending] = useActionState(saveAsset, undefined);
  const a = asset ?? { status: 'active' };
  const building = asBuilding ?? !!a.is_building;
  const home = asset ? `/assets/${asset.id}` : building ? '/buildings' : '/assets';
  const v = (k: string) => (a[k] ?? '') as string | number;

  const [typeId, setTypeId] = useState<number | null>(a.asset_type_id ?? null);
  const [categoryId, setCategoryId] = useState<string>(String(a.category_id ?? ''));
  const [seq, setSeq] = useState<string>(String(a.seq_no ?? ''));
  const [acquiredOn, setAcquiredOn] = useState<string>(a.acquired_on ?? '');
  // ครุภัณฑ์เดิมคงหมายเลขเดิมไว้ จนกว่าจะกดสร้างใหม่
  const [manualCode, setManualCode] = useState<string | null>(asset ? (a.asset_code ?? '') : null);
  const [, startSeq] = useTransition();
  const bCat = options.categories.find((c) => c.name === BUILDING_CATEGORY)?.id;
  const types = options.types.filter((t) => building || !bCat || t.category_id !== bCat);
  const cats = options.categories.filter((c) => c.id !== bCat);
  const type = options.types.find((t) => t.id === typeId);
  const autoCode = buildAssetCode(options.pattern, type?.code, seq === '' ? null : Number(seq), acquiredOn) ?? '';
  const code = manualCode ?? autoCode;

  const pickType = (t: Opt | null) => {
    setTypeId(t?.id ?? null);
    if (t?.category_id) setCategoryId(String(t.category_id));
    if (t && !asset) startSeq(async () => setSeq(String(await nextSeq(t.id))));
  };

  return (
    <form onSubmit={keepForm(action)} className="space-y-6">
      {asset && <input type="hidden" name="id" value={asset.id} />}
      {building && <input type="hidden" name="is_building" value="1" />}

      {building ? (
        <Section title="ข้อมูลอาคาร/สิ่งปลูกสร้าง">
          <Field label="ชื่ออาคาร/สิ่งปลูกสร้าง/งานปรับปรุง *" wide>
            <input className="input" name="building_name" required defaultValue={options.types.find((t) => t.id === a.asset_type_id)?.name ?? ''}
              placeholder="เช่น อาคารพัสดุ, ถนนคอนกรีตเสริมเหล็กหมายเลข 8" />
          </Field>
          <Field label="เลขทะเบียน (ถ้ามี)">
            <input className="input font-mono" name="asset_code" defaultValue={v('asset_code')} placeholder="กรอกเอง เช่น รหัส GFMIS" />
          </Field>
          <Field label="แบบแปลน/พื้นที่"><input className="input" name="brand_model" defaultValue={v('brand_model')} placeholder="เช่น แบบเลขที่ 9638, 773 ตร.ม." /></Field>
          <Field label="รายละเอียดเพิ่มเติม" wide><input className="input" name="name_detail" defaultValue={v('name_detail')} /></Field>
        </Section>
      ) : (
      <Section title="ข้อมูลครุภัณฑ์">
        <Field label="ชื่อครุภัณฑ์ *" wide>
          <TypePicker types={types} value={typeId} onChange={pickType} />
        </Field>
        <Field label="หมวด">
          <select className="input" name="category_id" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
            <option value="">— ไม่ระบุ —</option>
            {cats.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
          </select>
        </Field>
        <Field label="ลำดับที่ (ของชื่อครุภัณฑ์นี้)"><input className="input" name="seq_no" type="number" value={seq} onChange={(e) => setSeq(e.target.value)} /></Field>
        <Field label="หมายเลขครุภัณฑ์">
          <div className="flex gap-1">
            <input className="input font-mono" name="asset_code" value={code} onChange={(e) => setManualCode(e.target.value)} placeholder="สร้างอัตโนมัติ" />
            {manualCode !== null && autoCode && manualCode !== autoCode && (
              <button type="button" className="btn-secondary whitespace-nowrap px-2 text-xs" onClick={() => setManualCode(null)} title={autoCode}>ใช้เลขอัตโนมัติ</button>
            )}
          </div>
        </Field>
        <Field label="ยี่ห้อ/รุ่น"><input className="input" name="brand_model" defaultValue={v('brand_model')} /></Field>
        <Field label="หมายเลขเครื่อง (S/N)"><input className="input" name="serial_no" defaultValue={v('serial_no')} /></Field>
        <Field label="ทะเบียนรถ"><input className="input" name="plate_no" defaultValue={v('plate_no')} /></Field>
        <Field label="รายละเอียดเพิ่มเติม" wide><input className="input" name="name_detail" defaultValue={v('name_detail')} /></Field>
      </Section>
      )}

      <Section title="การได้มา">
        <Field label="วันที่ได้มา"><input className="input" name="acquired_on" type="date" value={acquiredOn} onChange={(e) => setAcquiredOn(e.target.value)} /></Field>
        <Field label="ปีงบประมาณ (พ.ศ.)"><FiscalYearInput acquiredOn={acquiredOn} initial={a.fiscal_year ?? null} /></Field>
        <Field label="ราคาต่อหน่วย (บาท)"><input className="input" name="price" inputMode="decimal" defaultValue={v('price')} /></Field>
        <Field label="วิธีได้มา"><Select name="acquisition_method_id" value={v('acquisition_method_id')} opts={options.methods} /></Field>
        <Field label="แหล่งเงิน"><Select name="funding_source_id" value={v('funding_source_id')} opts={options.funds} /></Field>
        <Field label="ผู้ขาย"><SearchSelect name="vendor_id" defaultValue={v('vendor_id')} options={options.vendors} placeholder="พิมพ์ชื่อผู้ขาย…" extra={[{ id: '', name: '— ไม่ระบุ —' }]} /></Field>
        <Field label="หลักฐาน (ใบส่งของ/ผู้บริจาค)"><input className="input" name="document_ref" defaultValue={v('document_ref')} /></Field>
        <Field label="เลขที่เอกสาร"><input className="input" name="document_no" defaultValue={v('document_no')} /></Field>
        <Field label={building ? 'ประกันผลงานถึง' : 'รับประกันถึง'}><input className="input" name="warranty_until" type="date" defaultValue={v('warranty_until')} /></Field>
        {a.acquisition_text && (
          <p className="text-xs text-slate-500 sm:col-span-2 lg:col-span-4">ข้อความจากระบบเดิม: {a.acquisition_text}</p>
        )}
      </Section>

      <Section title="การใช้งาน">
        <Field label="ฝ่าย/งานที่ใช้"><Select name="department_id" value={v('department_id')} opts={options.departments} /></Field>
        <Field label="สถานที่ตั้ง"><input className="input" name="location" defaultValue={v('location')} /></Field>
        <Field label="ผู้รับผิดชอบ"><input className="input" name="responsible_person" defaultValue={v('responsible_person')} /></Field>
        <Field label="สถานะ">
          <select className="input" name="status" defaultValue={v('status')}>
            {Object.entries(STATUS_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </Field>
        <Field label="วันที่จำหน่าย"><input className="input" name="disposed_on" type="date" defaultValue={v('disposed_on')} /></Field>
        {asset && <Field label="หมายเหตุการโอนย้าย (ถ้ามี)" wide><input className="input" name="movement_note" placeholder="บันทึกเมื่อเปลี่ยนฝ่าย/ผู้รับผิดชอบ" /></Field>}
        <Field label="หมายเหตุ" wide><textarea className="input" name="remark" rows={2} defaultValue={v('remark')} /></Field>
      </Section>

      {asset && asset.data_issues?.length > 0 && (
        <label className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm">
          <input type="checkbox" name="clear_issues" className="mt-1" />
          <span>
            ตรวจแก้ข้อมูลแล้ว (ล้างคำเตือน: {asset.data_issues.join(', ')})
          </span>
        </label>
      )}

      {state?.error && <p className="text-sm text-red-600">{state.error}</p>}
      <div className="flex gap-2">
        <button className="btn-primary" disabled={pending}>{pending ? 'กำลังบันทึก…' : 'บันทึก'}</button>
        <Link href={home} className="btn-secondary">ยกเลิก</Link>
      </div>
    </form>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="card p-5">
      <legend className="px-1 text-sm font-semibold text-slate-700">{title}</legend>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{children}</div>
    </fieldset>
  );
}

function Field({ label, wide, children }: { label: string; wide?: boolean; children: React.ReactNode }) {
  return (
    <div className={wide ? 'sm:col-span-2' : ''}>
      <span className="label">{label}</span>
      {children}
    </div>
  );
}

function Select({ name, value, opts }: { name: string; value: string | number; opts: Opt[] }) {
  return (
    <select className="input" name={name} defaultValue={value}>
      <option value="">— ไม่ระบุ —</option>
      {opts.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
    </select>
  );
}
