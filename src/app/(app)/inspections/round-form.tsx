'use client';

import ActionForm, { F } from '@/components/action-form';
import { saveRound } from './actions';

type Member = { name: string; position?: string; role?: string };

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export default function RoundForm({ round, defaultFy }: { round?: Record<string, any> | null; defaultFy?: number }) {
  const v = (k: string) => round?.[k] ?? '';
  const committee = ((round?.committee ?? []) as Member[]).map((m) => [m.name, m.position, m.role].join(' | ')).join('\n');
  return (
    <ActionForm action={saveRound}>
      {round && <input type="hidden" name="id" value={round.id} />}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <F label="ปีงบประมาณ (พ.ศ.) *"><input className="input" type="number" name="fiscal_year" defaultValue={v('fiscal_year') || defaultFy} required /></F>
        <F label="เลขที่คำสั่ง"><input className="input" name="order_no" defaultValue={v('order_no')} /></F>
        <F label="ลงวันที่"><input className="input" type="date" name="order_date" defaultValue={v('order_date')} /></F>
        <F label="สถานะ">
          <select className="input" name="status" defaultValue={v('status') || 'draft'}>
            <option value="draft">ร่าง</option><option value="in_progress">กำลังตรวจ</option><option value="completed">เสร็จสิ้น</option>
          </select>
        </F>
        <F label="วันเริ่มตรวจ"><input className="input" type="date" name="started_on" defaultValue={v('started_on')} /></F>
        <F label="วันที่รายงานผล"><input className="input" type="date" name="reported_on" defaultValue={v('reported_on')} /></F>
        <F label="หมายเหตุ" wide><input className="input" name="note" defaultValue={v('note')} /></F>
        <div className="sm:col-span-2 lg:col-span-4">
          <span className="label">คณะกรรมการ (บรรทัดละคน: ชื่อ | ตำแหน่ง | ประธานกรรมการ/กรรมการ)</span>
          <textarea className="input font-mono text-xs" rows={4} name="committee" defaultValue={committee}
            placeholder={'นายสมชาย ใจดี | นักวิชาการพัสดุ | ประธานกรรมการ\nนางสาวสมศรี รักงาน | พยาบาลวิชาชีพ | กรรมการ'} />
        </div>
      </div>
    </ActionForm>
  );
}
