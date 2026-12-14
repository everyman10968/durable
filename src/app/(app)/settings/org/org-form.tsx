'use client';

import { useActionState, useState } from 'react';
import { keepForm } from '@/lib/keep-form';
import { saveOrg } from '../actions';
import { buildAssetCode } from '@/lib/data';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export default function OrgForm({ org }: { org: Record<string, any> | null }) {
  const [state, action, pending] = useActionState(saveOrg, undefined);
  const [pattern, setPattern] = useState<string>(org?.asset_code_pattern ?? '{code}/{seq}');
  const v = (k: string) => org?.[k] ?? '';

  return (
    <form onSubmit={keepForm(action)} className="space-y-6">
      <fieldset className="card p-5">
        <legend className="px-1 text-sm font-semibold">หน่วยงาน (ใช้เป็นหัวรายงาน/หนังสือ)</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field org={org} k="org_name" label="ชื่อส่วนราชการ *" wide />
          <Field org={org} k="section_name" label="งาน/ฝ่าย (บรรทัดที่สอง)" wide />
          <Field org={org} k="address" label="เลขที่/หมู่" />
          <Field org={org} k="subdistrict" label="ตำบล" />
          <Field org={org} k="district" label="อำเภอ" />
          <Field org={org} k="province" label="จังหวัด" />
          <Field org={org} k="doc_prefix" label="ที่หนังสือ (เช่น ที่ ยส 0032.301/)" />
        </div>
      </fieldset>

      <fieldset className="card p-5">
        <legend className="px-1 text-sm font-semibold">ผู้ลงนามในรายงาน</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field org={org} k="supply_officer" label="เจ้าหน้าที่พัสดุ" />
          <Field org={org} k="supply_officer_position" label="ตำแหน่ง" />
          <Field org={org} k="supply_head" label="หัวหน้าเจ้าหน้าที่พัสดุ" />
          <Field org={org} k="supply_head_position" label="ตำแหน่ง" />
          <Field org={org} k="director" label="หัวหน้าหน่วยงาน/ผู้อำนวยการ" />
          <Field org={org} k="director_position" label="ตำแหน่ง" />
          <Field org={org} k="finance_officer" label="เจ้าหน้าที่การเงิน" />
        </div>
      </fieldset>

      <fieldset className="card p-5">
        <legend className="px-1 text-sm font-semibold">เลขครุภัณฑ์และเกณฑ์</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="asset_code_pattern">รูปแบบหมายเลขครุภัณฑ์</label>
            <input className="input font-mono" id="asset_code_pattern" name="asset_code_pattern" value={pattern} onChange={(e) => setPattern(e.target.value)} />
            <p className="mt-1 text-xs text-slate-500">
              ตัวแปร: <code>{'{code}'}</code> รหัสประเภท, <code>{'{seq}'}</code> ลำดับ, <code>{'{seq4}'}</code> ลำดับ 4 หลัก,
              <code> {'{fy}'}</code> ปีงบ พ.ศ., <code>{'{fy2}'}</code> ปีงบ 2 หลัก
            </p>
            <p className="mt-1 text-sm">ตัวอย่าง: <span className="font-mono text-teal-700">{buildAssetCode(pattern, '7110-006-0012', 15, '2026-11-01')}</span></p>
          </div>
          <div>
            <label className="label" htmlFor="capitalization_threshold">เกณฑ์ราคาต่อหน่วยที่ลงเป็นครุภัณฑ์ (บาท)</label>
            <input className="input" id="capitalization_threshold" name="capitalization_threshold" type="number" defaultValue={v('capitalization_threshold') || 10000} />
            <p className="mt-1 text-xs text-slate-500">ตรวจสอบกับหนังสือเวียนกรมบัญชีกลางฉบับล่าสุด</p>
          </div>
        </div>
      </fieldset>

      {state?.error && <p className="text-sm text-red-600">{state.error}</p>}
      {state?.ok && <p className="text-sm text-emerald-700">{state.ok}</p>}
      <button className="btn-primary" disabled={pending}>{pending ? 'กำลังบันทึก…' : 'บันทึก'}</button>
    </form>
  );
}

// ประกาศนอก OrgForm เพื่อไม่ให้ช่องกรอกถูกสร้างใหม่ (ค่าที่พิมพ์ไว้หาย) ตอนแก้รูปแบบเลข
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function Field({ k, label, wide, org }: { k: string; label: string; wide?: boolean; org: Record<string, any> | null }) {
  return (
    <div className={wide ? 'sm:col-span-2' : ''}>
      <label className="label" htmlFor={k}>{label}</label>
      <input className="input" id={k} name={k} defaultValue={org?.[k] ?? ''} />
    </div>
  );
}
