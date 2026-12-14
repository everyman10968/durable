'use client';

import ActionForm, { F } from '@/components/action-form';
import { saveMovement } from '../../../workflow-actions';

export default function TransferForm({
  asset,
  depts,
  today,
}: {
  asset: { id: number; department_id: number | null; responsible_person: string | null; location: string | null };
  depts: { id: number; name: string }[];
  today: string;
}) {
  return (
    <ActionForm action={saveMovement} submit="บันทึกการโอนย้าย">
      <input type="hidden" name="asset_id" value={asset.id} />
      <div className="grid gap-4 sm:grid-cols-2">
        <F label="ไปยังฝ่าย/งาน">
          <select className="input" name="to_department_id" defaultValue={asset.department_id ?? ''}>
            <option value="">— ไม่ระบุ —</option>
            {depts.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </F>
        <F label="ผู้รับผิดชอบคนใหม่"><input className="input" name="to_person" defaultValue={asset.responsible_person ?? ''} /></F>
        <F label="สถานที่ตั้งใหม่"><input className="input" name="location" defaultValue={asset.location ?? ''} /></F>
        <F label="วันที่โอนย้าย"><input className="input" type="date" name="moved_on" defaultValue={today} /></F>
        <F label="เลขที่เอกสาร"><input className="input" name="document_no" /></F>
        <F label="หมายเหตุ"><input className="input" name="note" /></F>
      </div>
    </ActionForm>
  );
}
