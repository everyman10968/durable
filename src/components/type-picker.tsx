'use client';

import { useMemo, useState } from 'react';

export type TypeOpt = { id: number; name: string; code?: string | null; category_id?: number | null };

/** เลือกชื่อครุภัณฑ์จากรายการ 1000+ รายการ: พิมพ์ชื่อหรือรหัสเพื่อกรอง */
export default function TypePicker({
  types,
  value,
  onChange,
}: {
  types: TypeOpt[];
  value: number | null;
  onChange: (t: TypeOpt | null) => void;
}) {
  const current = types.find((t) => t.id === value) ?? null;
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const hits = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return [];
    return types.filter((t) => t.name.toLowerCase().includes(s) || (t.code ?? '').replace(/\D/g, '').includes(s.replace(/[.\- ]/g, ''))).slice(0, 30);
  }, [q, types]);

  if (current && !open) {
    return (
      <div className="flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
        <input type="hidden" name="asset_type_id" value={current.id} />
        <span className="min-w-0 flex-1">{current.name}</span>
        {current.code && <span className="font-mono text-xs text-slate-500">{current.code}</span>}
        <button type="button" className="text-xs text-teal-700 hover:underline" onClick={() => setOpen(true)}>เปลี่ยน</button>
      </div>
    );
  }

  return (
    <div className="relative">
      {current && <input type="hidden" name="asset_type_id" value={current.id} />}
      <input
        className="input"
        autoFocus={open}
        value={q}
        onChange={(e) => setQ(e.target.value)}
        onBlur={() => setTimeout(() => current && setOpen(false), 150)}
        placeholder="พิมพ์ชื่อหรือรหัสครุภัณฑ์ เช่น เก้าอี้, 7110…"
      />
      {q && (
        <ul className="absolute z-20 mt-1 max-h-72 w-full overflow-auto rounded-lg border border-slate-200 bg-white text-sm shadow-lg">
          {hits.length === 0 && <li className="px-3 py-2 text-slate-400">ไม่พบ — เพิ่มชื่อใหม่ได้ที่ ตั้งค่า → ชื่อ/รหัสครุภัณฑ์</li>}
          {hits.map((t) => (
            <li key={t.id}>
              <button type="button" className="flex w-full gap-2 px-3 py-2 text-left hover:bg-teal-50"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => { onChange(t); setQ(''); setOpen(false); }}>
                <span className="min-w-0 flex-1">{t.name}</span>
                <span className="font-mono text-xs text-slate-500">{t.code}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
