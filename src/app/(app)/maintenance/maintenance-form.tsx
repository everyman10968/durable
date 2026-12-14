'use client';

import ActionForm, { F } from '@/components/action-form';
import AssetPicker from '@/components/asset-picker';
import SearchSelect from '@/components/search-select';
import type { AssetHit } from '../shared-actions';
import { saveMaintenance } from '../workflow-actions';
import { MAINT_KIND, MAINT_STATUS } from '@/lib/format';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export default function MaintenanceForm({ rec, asset, vendors, today }: { rec?: Record<string, any> | null; asset?: AssetHit | null; vendors: { id: number; name: string }[]; today: string }) {
  const v = (k: string) => rec?.[k] ?? '';
  return (
    <ActionForm action={saveMaintenance}>
      {rec && <input type="hidden" name="id" value={rec.id} />}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <F label="ครุภัณฑ์ *" wide><AssetPicker initial={asset} autoFocus={!asset} /></F>
        <F label="ประเภทงาน">
          <select className="input" name="kind" defaultValue={v('kind') || 'repair'}>
            {Object.entries(MAINT_KIND).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </F>
        <F label="สถานะ">
          <select className="input" name="status" defaultValue={v('status') || 'reported'}>
            {Object.entries(MAINT_STATUS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </F>
        <F label="วันที่แจ้ง"><input className="input" type="date" name="reported_on" defaultValue={v('reported_on') || today} /></F>
        <F label="ผู้แจ้ง"><input className="input" name="reported_by" defaultValue={v('reported_by')} /></F>
        <F label="ผู้ขาย/ร้านซ่อม">
          <SearchSelect name="vendor_id" defaultValue={v('vendor_id')} options={vendors} placeholder="พิมพ์ชื่อร้าน…" extra={[{ id: '', name: '— ไม่ระบุ —' }]} />
        </F>
        <F label="ช่าง/ผู้ซ่อม"><input className="input" name="technician" defaultValue={v('technician')} /></F>
        <F label="อาการ/ปัญหา" wide><textarea className="input" rows={2} name="symptom" defaultValue={v('symptom')} /></F>
        <F label="สาเหตุ" wide><textarea className="input" rows={2} name="cause" defaultValue={v('cause')} /></F>
        <F label="การแก้ไข/รายการซ่อม" wide><textarea className="input" rows={2} name="action_taken" defaultValue={v('action_taken')} /></F>
        <F label="ค่าใช้จ่าย (บาท)"><input className="input" type="number" step="0.01" name="cost" defaultValue={v('cost')} /></F>
        <F label="วันที่เสร็จ"><input className="input" type="date" name="completed_on" defaultValue={v('completed_on')} /></F>
        <F label="ครบกำหนดครั้งถัดไป"><input className="input" type="date" name="next_due_on" defaultValue={v('next_due_on')} /></F>
        <F label="หมายเหตุ"><input className="input" name="note" defaultValue={v('note')} /></F>
      </div>
      <p className="mt-3 text-xs text-slate-500">งานซ่อมที่ยังไม่เสร็จจะเปลี่ยนสถานะครุภัณฑ์เป็น &quot;ส่งซ่อม&quot; ซ่อมเสร็จจะกลับเป็น &quot;ใช้งาน&quot; และซ่อมไม่ได้จะเป็น &quot;ชำรุด&quot;</p>
    </ActionForm>
  );
}
