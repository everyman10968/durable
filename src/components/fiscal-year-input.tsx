'use client';

import { useState } from 'react';
import { fiscalYear } from '@/lib/data';

/** ช่องปีงบประมาณ (พ.ศ.): ตามวันที่ได้มาอัตโนมัติ จนกว่าผู้ใช้จะแก้เอง
 *  เช่น ใช้งบปี 2568 แต่ส่งของปีงบ 2569 ก็แก้เป็น 2568 ได้ */
export default function FiscalYearInput({ acquiredOn, initial }: { acquiredOn: string; initial?: number | null }) {
  const auto = acquiredOn ? fiscalYear(acquiredOn) : null;
  const initialAuto = initial == null || initial === auto;
  const [manual, setManual] = useState<string | null>(initialAuto ? null : String(initial));
  const value = manual ?? (auto ? String(auto) : '');
  return (
    <div>
      <input className="input" name="fiscal_year" inputMode="numeric" placeholder="เช่น 2569" value={value}
        onChange={(e) => setManual(e.target.value.replace(/\D/g, '').slice(0, 4))} />
      <p className="mt-1 text-xs text-slate-400">
        {manual === null
          ? 'คิดจากวันที่ได้มา แก้ได้ถ้าใช้งบต่างปี'
          : <>กำหนดเอง · <button type="button" className="text-teal-700 hover:underline" onClick={() => setManual(null)}>ใช้ตามวันที่ได้มา</button></>}
      </p>
    </div>
  );
}
