'use client';

import { useId, useMemo, useRef, useState } from 'react';

export type SearchOpt = { id: number | string; name: string };

// ตัดช่องว่างและตัวพิมพ์ใหญ่เล็กออก ให้พิมพ์ "ดูโฮม" เจอ "บริษัท ดูโฮม จำกัด"
const norm = (s: string) => s.toLowerCase().replace(/\s+/g, '');

/**
 * ช่องเลือกแบบพิมพ์ค้นหา ใช้แทน <select> ที่มีตัวเลือกยาว (เช่น ผู้ขาย)
 * ส่งค่าผ่าน hidden input ชื่อ `name` จึงใช้ได้ทั้งฟอร์ม GET (ตัวกรอง) และ server action
 * `extra` = ตัวเลือกพิเศษที่แสดงบนสุดเสมอ เช่น { id: '', name: 'ทุกผู้ขาย' }
 */
export default function SearchSelect({
  name, options, defaultValue = '', placeholder = 'พิมพ์เพื่อค้นหา…', extra = [], ariaLabel, className = '',
}: {
  name: string;
  options: SearchOpt[];
  defaultValue?: string | number | null;
  placeholder?: string;
  extra?: SearchOpt[];
  ariaLabel?: string;
  className?: string;
}) {
  const all = useMemo(() => [...extra, ...options], [extra, options]);
  const labelOf = (v: string) => all.find((o) => String(o.id) === v)?.name ?? '';
  const [value, setValue] = useState(String(defaultValue ?? ''));
  const [text, setText] = useState(() => labelOf(String(defaultValue ?? '')));
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const listId = useId();
  const listRef = useRef<HTMLUListElement>(null);

  // ตอนเปิดครั้งแรก (ข้อความตรงกับค่าที่เลือก) แสดงทั้งหมด พอเริ่มพิมพ์จึงกรอง
  const typed = text !== labelOf(value);
  const shown = useMemo(() => {
    if (!typed || !text.trim()) return all;
    const q = norm(text);
    return [...extra.filter((o) => norm(o.name).includes(q)), ...options.filter((o) => norm(o.name).includes(q))];
  }, [typed, text, all, extra, options]);

  const choose = (o: SearchOpt) => {
    setValue(String(o.id));
    setText(o.name);
    setOpen(false);
  };
  const close = () => { setOpen(false); setText(labelOf(value)); };
  const move = (d: number) => {
    const n = Math.max(0, Math.min(shown.length - 1, active + d));
    setActive(n);
    listRef.current?.children[n]?.scrollIntoView({ block: 'nearest' });
  };

  return (
    <div className={`relative ${className}`}>
      <input type="hidden" name={name} value={value} />
      <input
        className="input pr-8"
        role="combobox"
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-controls={listId}
        autoComplete="off"
        placeholder={placeholder}
        value={text}
        onFocus={(e) => { e.currentTarget.select(); setOpen(true); setActive(0); }}
        onChange={(e) => { setText(e.target.value); setOpen(true); setActive(0); }}
        onBlur={close}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); if (!open) setOpen(true); else move(1); }
          else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1); }
          else if (e.key === 'Enter' && open) { e.preventDefault(); if (shown[active]) choose(shown[active]); }
          else if (e.key === 'Escape') close();
        }}
      />
      <svg className="pointer-events-none absolute right-2.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" viewBox="0 0 20 20" fill="currentColor" aria-hidden>
        <path fillRule="evenodd" d="M9 3.5a5.5 5.5 0 1 0 3.4 9.83l3.13 3.14a.75.75 0 1 0 1.06-1.06l-3.13-3.14A5.5 5.5 0 0 0 9 3.5ZM5 9a4 4 0 1 1 8 0 4 4 0 0 1-8 0Z" clipRule="evenodd" />
      </svg>
      {open && (
        <ul
          id={listId}
          ref={listRef}
          role="listbox"
          className="absolute z-30 mt-1 max-h-72 w-full min-w-64 overflow-auto rounded-lg border border-slate-200 bg-white py-1 text-sm shadow-lg"
        >
          {shown.length === 0 && <li className="px-3 py-2 text-slate-400">ไม่พบ &quot;{text}&quot;</li>}
          {shown.map((o, i) => (
            <li
              key={`${o.id}`}
              role="option"
              aria-selected={String(o.id) === value}
              // mousedown ก่อน blur เพื่อไม่ให้รายการปิดก่อนเลือก
              onMouseDown={(e) => { e.preventDefault(); choose(o); }}
              onMouseEnter={() => setActive(i)}
              className={`cursor-pointer px-3 py-1.5 ${i === active ? 'bg-teal-50 text-teal-900' : ''} ${String(o.id) === value ? 'font-medium text-teal-700' : ''} ${i < extra.length && !typed ? 'text-slate-500' : ''}`}
            >
              {o.name}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
