'use client';

import { useState, useTransition } from 'react';
import { setInspectionResult } from '../actions';
import { INSPECT_RESULT, INSPECT_STYLE } from '@/lib/format';

/** เลือกผลตรวจแล้วบันทึกทันที */
export default function ResultCell({ roundId, assetId, initial, disabled }: { roundId: number; assetId: number; initial: string; disabled?: boolean }) {
  const [value, setValue] = useState(initial);
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="flex items-center gap-1">
      <select
        className={`input py-1 text-xs ${value ? INSPECT_STYLE[value] : ''}`}
        value={value}
        disabled={disabled || pending}
        onChange={(e) => {
          const next = e.target.value;
          const prev = value;
          setValue(next);
          start(async () => {
            const r = await setInspectionResult(roundId, assetId, next || null);
            if (r.error) { setErr(r.error); setValue(prev); } else setErr(null);
          });
        }}
      >
        <option value="">— ยังไม่ตรวจ —</option>
        {Object.entries(INSPECT_RESULT).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
      </select>
      {pending && <span className="text-xs text-slate-400">…</span>}
      {err && <span className="text-xs text-red-600" title={err}>!</span>}
    </div>
  );
}
