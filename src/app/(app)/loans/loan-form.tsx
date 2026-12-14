'use client';

import ActionForm, { F } from '@/components/action-form';
import AssetPicker from '@/components/asset-picker';
import { saveLoan } from '../workflow-actions';
import { LOAN_TYPE } from '@/lib/format';

export default function LoanForm({ today }: { today: string }) {
  return (
    <ActionForm action={saveLoan}>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <F label="ครุภัณฑ์ *" wide><AssetPicker /></F>
        <F label="ประเภทการยืม">
          <select className="input" name="loan_type">
            {Object.entries(LOAN_TYPE).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </F>
        <F label="วันที่ยืม"><input className="input" type="date" name="requested_on" defaultValue={today} /></F>
        <F label="ผู้ยืม *"><input className="input" name="borrower_name" required /></F>
        <F label="หน่วยงานผู้ยืม"><input className="input" name="borrower_org" /></F>
        <F label="กำหนดส่งคืน"><input className="input" type="date" name="due_on" /></F>
        <F label="วัตถุประสงค์"><input className="input" name="purpose" /></F>
        <F label="หมายเหตุ" wide><input className="input" name="note" /></F>
      </div>
    </ActionForm>
  );
}
