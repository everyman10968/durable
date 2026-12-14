'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import { searchAssets, type AssetHit } from '@/app/(app)/shared-actions';
import { STATUS_LABEL } from '@/lib/format';

/** ช่องเลือกครุภัณฑ์: พิมพ์หมายเลขครุภัณฑ์/ชื่อ แล้วเลือกจากรายการ */
export default function AssetPicker({
  name = 'asset_id',
  initial,
  includeDisposed = false,
  onPick,
  autoFocus,
}: {
  name?: string;
  initial?: AssetHit | null;
  includeDisposed?: boolean;
  onPick?: (a: AssetHit) => void;
  autoFocus?: boolean;
}) {
  const [picked, setPicked] = useState<AssetHit | null>(initial ?? null);
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<AssetHit[]>([]);
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (timer.current) clearTimeout(timer.current);
    if (!q.trim()) return;
    timer.current = setTimeout(() => {
      start(async () => {
        setHits(await searchAssets(q, includeDisposed));
        setOpen(true);
      });
    }, 250);
  }, [q, includeDisposed]);

  const choose = (a: AssetHit) => {
    setPicked(a);
    setOpen(false);
    setQ('');
    onPick?.(a);
  };

  if (picked) {
    return (
      <div className="flex items-center gap-2 rounded-lg border border-teal-300 bg-teal-50 px-3 py-2 text-sm">
        <input type="hidden" name={name} value={picked.id} />
        <span className="font-mono text-xs font-medium">{picked.asset_code ?? '(ไม่มีหมายเลข)'}</span>
        <span className="min-w-0 flex-1 truncate">{picked.type_name}</span>
        <button type="button" className="text-xs text-teal-700 hover:underline" onClick={() => setPicked(null)}>เปลี่ยน</button>
      </div>
    );
  }

  return (
    <div className="relative">
      <input
        className="input"
        value={q}
        autoFocus={autoFocus}
        onChange={(e) => setQ(e.target.value)}
        onFocus={() => hits.length && setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            if (hits[0]) choose(hits[0]);
          }
        }}
        placeholder="พิมพ์หมายเลขครุภัณฑ์ หรือชื่อครุภัณฑ์…"
      />
      {pending && <span className="absolute right-3 top-2.5 text-xs text-slate-400">ค้นหา…</span>}
      {open && q && (
        <ul className="absolute z-20 mt-1 max-h-72 w-full overflow-auto rounded-lg border border-slate-200 bg-white text-sm shadow-lg">
          {hits.length === 0 && <li className="px-3 py-2 text-slate-400">ไม่พบ</li>}
          {hits.map((h) => (
            <li key={h.id}>
              <button type="button" onClick={() => choose(h)} className="flex w-full items-start gap-2 px-3 py-2 text-left hover:bg-teal-50">
                <span className="w-36 shrink-0 font-mono text-xs font-medium">{h.asset_code ?? '(ไม่มีหมายเลข)'}</span>
                <span className="min-w-0 flex-1">
                  {h.type_name}
                  <span className="block text-xs text-slate-400">{[h.department_name, STATUS_LABEL[h.status]].filter(Boolean).join(' · ')}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
