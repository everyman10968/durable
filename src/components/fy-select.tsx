'use client';

import { useRouter } from 'next/navigation';

/** เลือกปีงบประมาณแล้วเปลี่ยนหน้าทันที (value 'all' = ทั้งหมด) */
export default function FySelect({ value, years, current, basePath }: { value: string; years: number[]; current: number; basePath: string }) {
  const router = useRouter();
  return (
    <select className="input w-auto" aria-label="ปีงบประมาณ" value={value}
      onChange={(e) => router.push(e.target.value === String(current) ? basePath : `${basePath}?fy=${e.target.value}`)}>
      {years.map((y) => <option key={y} value={y}>ปีงบประมาณ {y}{y === current ? ' (ปัจจุบัน)' : ''}</option>)}
      <option value="all">ทุกปีงบประมาณ</option>
    </select>
  );
}
