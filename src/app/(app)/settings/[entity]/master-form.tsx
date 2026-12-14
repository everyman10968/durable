'use client';

import { useActionState } from 'react';
import { keepForm } from '@/lib/keep-form';
import Link from 'next/link';
import { saveMaster } from '../actions';
import type { MasterDef } from '@/lib/master-data';

type Opt = { id: number; name: string };

export default function MasterForm({
  entity,
  def,
  row,
  refs,
  q,
}: {
  entity: string;
  def: MasterDef;
  row: Record<string, unknown> | null;
  refs: Record<string, Opt[]>;
  q: string;
}) {
  const [state, action, pending] = useActionState(saveMaster, undefined);
  const val = (k: string) => (row?.[k] ?? '') as string | number;

  return (
    <form onSubmit={keepForm(action)} className="card p-5" key={String(row?.id ?? 'new')}>
      <input type="hidden" name="_entity" value={entity} />
      <input type="hidden" name="_q" value={q} />
      {row && <input type="hidden" name="_id" value={String(row.id)} />}
      <h2 className="mb-4 font-semibold">{row ? `แก้ไข: ${row.name ?? row.code ?? row.id}` : `เพิ่ม${def.title}`}</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {def.fields.map((f) => (
          <div key={f.key} className={f.type === 'textarea' || (f.key === 'name' && def.fields.length > 2) ? 'sm:col-span-2' : ''}>
            {f.type === 'bool' ? (
              <label className="mt-6 flex items-center gap-2 text-sm">
                <input type="checkbox" name={f.key} defaultChecked={Boolean(row?.[f.key] ?? (f.key === 'is_depreciable'))} />
                {f.label}
              </label>
            ) : (
              <>
                <label className="label" htmlFor={f.key}>{f.label}{f.required && ' *'}</label>
                {f.type === 'textarea' ? (
                  <textarea className="input" id={f.key} name={f.key} rows={2} defaultValue={val(f.key)} />
                ) : f.type === 'ref' ? (
                  <select className="input" id={f.key} name={f.key} defaultValue={val(f.key)}>
                    <option value="">— ไม่ระบุ —</option>
                    {(refs[f.ref!] ?? []).map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
                  </select>
                ) : (
                  <input className="input" id={f.key} name={f.key} type={f.type === 'number' ? 'number' : 'text'}
                    step={f.type === 'number' ? 'any' : undefined} defaultValue={val(f.key)} required={f.required} />
                )}
              </>
            )}
            {f.help && <p className="mt-1 text-xs text-slate-400">{f.help}</p>}
          </div>
        ))}
        {def.hasActive && (
          <label className="mt-6 flex items-center gap-2 text-sm">
            <input type="checkbox" name="active" defaultChecked={row ? Boolean(row.active) : true} />
            ใช้งานอยู่ (ปิดเพื่อซ่อนจากตัวเลือก)
          </label>
        )}
      </div>
      {state?.error && <p className="mt-3 text-sm text-red-600">{state.error}</p>}
      <div className="mt-4 flex gap-2">
        <button className="btn-primary" disabled={pending}>{pending ? 'กำลังบันทึก…' : 'บันทึก'}</button>
        {row && <Link href={`/settings/${entity}${q ? `?q=${encodeURIComponent(q)}` : ''}`} className="btn-secondary">ยกเลิก</Link>}
      </div>
    </form>
  );
}
