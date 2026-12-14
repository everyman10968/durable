'use client';

import { useActionState } from 'react';
import { keepForm } from '@/lib/keep-form';
import { saveDisposal } from '../workflow-actions';
import { DISPOSAL_METHOD } from '@/lib/format';
import { F } from '@/components/action-form';

/** ฟอร์มบันทึกจำหน่าย: ช่องเลือกครุภัณฑ์อยู่ในตารางด้านบน (form="dispose-form") */
export default function DisposeForm({ today }: { today: string }) {
  const [state, action, pending] = useActionState(saveDisposal, undefined);
  return (
    <form id="dispose-form" className="card p-5"
      onSubmit={keepForm(action, () => {
        const n = document.querySelectorAll('input[form="dispose-form"][name="asset_id"]:checked').length;
        if (!n) { alert('กรุณาเลือกครุภัณฑ์ในตารางอย่างน้อย 1 รายการ'); return false; }
        return confirm(`บันทึกจำหน่าย ${n} รายการ? สถานะจะเปลี่ยนเป็น "จำหน่ายแล้ว"`);
      })}>
      <h2 className="mb-4 font-semibold">บันทึกการจำหน่ายรายการที่เลือก</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <F label="วิธีจำหน่าย *">
          <select className="input" name="method" required defaultValue="">
            <option value="" disabled>— เลือก —</option>
            {Object.entries(DISPOSAL_METHOD).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </F>
        <F label="เลขที่หนังสืออนุมัติ"><input className="input" name="approved_doc_no" /></F>
        <F label="วันที่อนุมัติ"><input className="input" type="date" name="approved_on" /></F>
        <F label="วันที่จำหน่าย"><input className="input" type="date" name="disposed_on" defaultValue={today} /></F>
        <F label="เงินที่ได้รับ (บาท)"><input className="input" type="number" step="0.01" name="proceeds" /></F>
        <F label="ผู้ซื้อ/ผู้รับโอน"><input className="input" name="recipient" /></F>
        <F label="หมายเหตุ" wide><input className="input" name="note" /></F>
      </div>
      {state?.error && <p className="mt-3 text-sm text-red-600">{state.error}</p>}
      <button className="btn-primary mt-4" disabled={pending}>{pending ? 'กำลังบันทึก…' : 'บันทึกจำหน่าย'}</button>
    </form>
  );
}
