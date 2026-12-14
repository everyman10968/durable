'use client';

import { useActionState, useMemo, useState, useTransition } from 'react';
import { keepForm } from '@/lib/keep-form';
import Link from 'next/link';
import { nextSeq, saveBatch } from './actions';
import { MAX_BATCH, buildAssetCode, BUILDING_CATEGORY } from '@/lib/data';
import { fmtMoney } from '@/lib/format';
import TypePicker from '@/components/type-picker';
import SearchSelect from '@/components/search-select';
import FiscalYearInput from '@/components/fiscal-year-input';
import type { AssetFormOptions } from './asset-form';

type Opt = { id: number; name: string };
type Item = { serial: string; dept: string; loc: string };

export default function BatchForm({ options }: { options: AssetFormOptions }) {
  const bCat = options.categories.find((c) => c.name === BUILDING_CATEGORY)?.id;
  const [state, action, pending] = useActionState(saveBatch, undefined);
  const [typeId, setTypeId] = useState<number | null>(null);
  const [categoryId, setCategoryId] = useState('');
  const [acquiredOn, setAcquiredOn] = useState('');
  const [price, setPrice] = useState('');
  const [qty, setQty] = useState(1);
  const [start, setStart] = useState(1);
  const [defDept, setDefDept] = useState('');
  const [items, setItems] = useState<Item[]>([]);
  const [showItems, setShowItems] = useState(false);
  const [seqLoading, startSeq] = useTransition();

  const type = options.types.find((t) => t.id === typeId);
  const end = start + qty - 1;
  const code = (n: number) => buildAssetCode(options.pattern, type?.code, n, acquiredOn) ?? '';
  const qtyOk = Number.isInteger(qty) && qty >= 1 && qty <= MAX_BATCH;
  const deptName = useMemo(() => new Map(options.departments.map((d) => [String(d.id), d.name])), [options.departments]);
  const item = (i: number): Item => items[i] ?? { serial: '', dept: '', loc: '' };

  const pickType = (t: { id: number; category_id?: number | null } | null) => {
    setTypeId(t?.id ?? null);
    if (t?.category_id) setCategoryId(String(t.category_id));
    if (t) startSeq(async () => setStart(await nextSeq(t.id)));
  };

  const setItem = (i: number, patch: Partial<Item>) =>
    setItems((prev) => {
      const next = [...prev];
      for (let k = next.length; k <= i; k++) next[k] = { serial: '', dept: '', loc: '' };
      next[i] = { ...next[i], ...patch };
      return next;
    });

  // วางหลายบรรทัดจาก Excel: กระจายลงแถวถัดไป
  const onPaste = (i: number, field: 'serial' | 'loc') => (e: React.ClipboardEvent<HTMLInputElement>) => {
    const lines = e.clipboardData.getData('text').split(/\r?\n/).map((s) => s.split('\t')[0].trim());
    if (lines.length < 2) return;
    e.preventDefault();
    if (lines.at(-1) === '') lines.pop();
    setItems((prev) => {
      const next = [...prev];
      lines.forEach((v, k) => {
        const idx = i + k;
        if (idx >= qty) return;
        next[idx] = { ...(next[idx] ?? { serial: '', dept: '', loc: '' }), [field]: v };
      });
      return next;
    });
  };

  return (
    <form className="space-y-6"
      onSubmit={keepForm(action, () => confirm(`บันทึกครุภัณฑ์ ${qty} รายการ หมายเลข ${code(start)} ถึง ${code(end)}?`))}>
      <fieldset className="card p-5">
        <legend className="px-1 text-sm font-semibold text-slate-700">1. ข้อมูลที่เหมือนกันทุกรายการ</legend>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <F label="ชื่อครุภัณฑ์ *" wide><TypePicker types={options.types.filter((t) => t.category_id !== bCat)} value={typeId} onChange={pickType} /></F>
          <F label="หมวด">
            <select className="input" name="category_id" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
              <option value="">— ไม่ระบุ —</option>
              {options.categories.filter((o) => o.id !== bCat).map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
            </select>
          </F>
          <F label="ยี่ห้อ/รุ่น"><input className="input" name="brand_model" /></F>
          <F label="วันที่ได้มา"><input className="input" type="date" name="acquired_on" value={acquiredOn} onChange={(e) => setAcquiredOn(e.target.value)} /></F>
          <F label="ปีงบประมาณ (พ.ศ.)"><FiscalYearInput acquiredOn={acquiredOn} /></F>
          <F label="ราคาต่อหน่วย (บาท)"><input className="input" name="price" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} /></F>
          <F label="วิธีได้มา"><Sel name="acquisition_method_id" opts={options.methods} /></F>
          <F label="แหล่งเงิน"><Sel name="funding_source_id" opts={options.funds} /></F>
          <F label="ผู้ขาย"><SearchSelect name="vendor_id" options={options.vendors} placeholder="พิมพ์ชื่อผู้ขาย…" extra={[{ id: '', name: '— ไม่ระบุ —' }]} /></F>
          <F label="หลักฐาน (ใบส่งของ/ผู้บริจาค)"><input className="input" name="document_ref" /></F>
          <F label="เลขที่เอกสาร"><input className="input" name="document_no" /></F>
          <F label="รับประกันถึง"><input className="input" type="date" name="warranty_until" /></F>
          <F label="ฝ่าย/งาน (ค่าเริ่มต้น)">
            <select className="input" name="department_id" value={defDept} onChange={(e) => setDefDept(e.target.value)}>
              <option value="">— ไม่ระบุ —</option>
              {options.departments.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
            </select>
          </F>
          <F label="สถานที่ตั้ง (ค่าเริ่มต้น)"><input className="input" name="location" /></F>
          <F label="ผู้รับผิดชอบ"><input className="input" name="responsible_person" /></F>
          <F label="รายละเอียดเพิ่มเติม"><input className="input" name="name_detail" /></F>
          <F label="หมายเหตุ" wide><input className="input" name="remark" /></F>
        </div>
      </fieldset>

      <fieldset className="card border-teal-300 p-5">
        <legend className="px-1 text-sm font-semibold text-slate-700">2. จำนวนและหมายเลขครุภัณฑ์</legend>
        <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-4">
          <F label="จำนวน *">
            <input className="input" type="number" name="qty" min={1} max={MAX_BATCH} value={qty}
              onChange={(e) => setQty(Math.max(0, Math.floor(Number(e.target.value) || 0)))} />
          </F>
          <F label={`เริ่มเลข${seqLoading ? ' (กำลังหาเลขถัดไป…)' : ''}`}>
            <input className="input" type="number" name="start" min={1} value={start}
              onChange={(e) => setStart(Math.max(1, Math.floor(Number(e.target.value) || 1)))} />
          </F>
          <F label="ถึงเลข">
            <input className="input" type="number" min={start} value={end}
              onChange={(e) => setQty(Math.max(1, Math.floor(Number(e.target.value) || start) - start + 1))} />
          </F>
          <div className="rounded-lg bg-slate-50 p-3 text-sm">
            <div className="text-slate-500">มูลค่ารวม</div>
            <div className="text-lg font-semibold tabular-nums">{fmtMoney(qty * (Number(price.replace(/,/g, '')) || 0))}</div>
          </div>
        </div>
        {!qtyOk && <p className="mt-2 text-sm text-red-600">จำนวนต้องอยู่ระหว่าง 1–{MAX_BATCH}</p>}
        {type && !type.code && <p className="mt-2 text-sm text-red-600">ชื่อครุภัณฑ์นี้ยังไม่มีรหัส ใส่รหัสได้ที่ ตั้งค่า → ชื่อ/รหัสครุภัณฑ์</p>}
        {type?.code && qtyOk && (
          <p className="mt-3 text-sm">
            จะได้หมายเลข <span className="font-mono text-teal-700">{code(start)}</span>
            {qty > 1 && <> ถึง <span className="font-mono text-teal-700">{code(end)}</span></>}
            <span className="text-slate-500"> · ระบบตรวจเลขซ้ำก่อนบันทึก</span>
          </p>
        )}
        {!type && <p className="mt-3 text-sm text-slate-500">เลือกชื่อครุภัณฑ์ก่อน ระบบจะหาเลขถัดไปให้</p>}
      </fieldset>

      <fieldset className="card p-5">
        <legend className="px-1 text-sm font-semibold text-slate-700">3. รายละเอียดรายตัว (ไม่บังคับ)</legend>
        {!showItems ? (
          <button type="button" className="btn-secondary" onClick={() => setShowItems(true)} disabled={!qtyOk}>
            ใส่ S/N หรือแยกฝ่าย/งานรายตัว
          </button>
        ) : (
          <>
            <p className="mb-2 text-sm text-slate-500">ช่องว่าง = ใช้ค่าเริ่มต้นจากข้อ 1 · คัดลอกทั้งคอลัมน์จาก Excel แล้ววางที่ช่องแรกได้</p>
            <div className="max-h-[28rem] overflow-y-auto">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-slate-50 text-slate-600">
                  <tr><th className="px-2 py-2 text-left font-medium">#</th><th className="px-2 py-2 text-left font-medium">หมายเลขครุภัณฑ์</th><th className="px-2 py-2 text-left font-medium">หมายเลขเครื่อง (S/N)</th><th className="px-2 py-2 text-left font-medium">ฝ่าย/งาน</th><th className="px-2 py-2 text-left font-medium">สถานที่ตั้ง</th></tr>
                </thead>
                <tbody>
                  {qtyOk && Array.from({ length: qty }, (_, i) => (
                    <tr key={i} className="border-t border-slate-100">
                      <td className="px-2 py-1 text-slate-400">{i + 1}</td>
                      <td className="px-2 py-1 font-mono text-xs">{code(start + i) || `/${start + i}`}</td>
                      <td className="px-2 py-1"><input className="input py-1" value={item(i).serial} onChange={(e) => setItem(i, { serial: e.target.value })} onPaste={onPaste(i, 'serial')} /></td>
                      <td className="px-2 py-1">
                        <select className="input py-1" value={item(i).dept} onChange={(e) => setItem(i, { dept: e.target.value })}>
                          <option value="">({deptName.get(defDept) ?? 'ค่าเริ่มต้น'})</option>
                          {options.departments.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
                        </select>
                      </td>
                      <td className="px-2 py-1"><input className="input py-1" value={item(i).loc} onChange={(e) => setItem(i, { loc: e.target.value })} onPaste={onPaste(i, 'loc')} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
        {/* ส่งค่ารายตัวตามลำดับ (ซ่อน) เพื่อให้ตรงกับจำนวน */}
        {qtyOk && Array.from({ length: qty }, (_, i) => (
          <span key={i} hidden>
            <input type="hidden" name="item_serial" value={item(i).serial} />
            <input type="hidden" name="item_department" value={item(i).dept} />
            <input type="hidden" name="item_location" value={item(i).loc} />
          </span>
        ))}
      </fieldset>

      {state?.error && <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{state.error}</p>}
      <div className="flex gap-2">
        <button className="btn-primary" disabled={pending || !qtyOk || !type?.code}>
          {pending ? 'กำลังบันทึก…' : `บันทึก ${qtyOk ? qty : ''} รายการ`}
        </button>
        <Link href="/assets" className="btn-secondary">ยกเลิก</Link>
      </div>
    </form>
  );
}

function F({ label, wide, children }: { label: string; wide?: boolean; children: React.ReactNode }) {
  return (
    <div className={wide ? 'sm:col-span-2' : ''}>
      <span className="label">{label}</span>
      {children}
    </div>
  );
}

function Sel({ name, opts }: { name: string; opts: Opt[] }) {
  return (
    <select className="input" name={name} defaultValue="">
      <option value="">— ไม่ระบุ —</option>
      {opts.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
    </select>
  );
}
