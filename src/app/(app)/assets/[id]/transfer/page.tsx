import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireLevel } from '@/lib/supabase/server';
import { PageHeader } from '@/components/ui';
import { todayISO } from '@/lib/data';
import TransferForm from './transfer-form';

export default async function TransferPage({ params }: PageProps<'/assets/[id]/transfer'>) {
  const { id } = await params;
  const { supabase } = await requireLevel(3);
  const [{ data: a }, { data: depts }] = await Promise.all([
    supabase.from('art_asset_register').select('id, register_no, type_name, asset_code, department_id, department_name, responsible_person, location').eq('id', Number(id)).maybeSingle(),
    supabase.from('art_departments').select('id, name').eq('active', true).order('name'),
  ]);
  if (!a) notFound();
  return (
    <div className="max-w-4xl">
      <Link href={`/assets/${a.id}`} className="text-sm text-teal-700 hover:underline">‹ กลับ</Link>
      <PageHeader title="โอนย้าย / เปลี่ยนผู้รับผิดชอบ" sub={`${a.asset_code ?? '(ไม่มีหมายเลข)'} · ${a.type_name ?? ''}`} />
      <div className="card mb-4 grid gap-2 p-4 text-sm sm:grid-cols-3">
        <div><span className="text-slate-500">ฝ่าย/งานปัจจุบัน</span><div>{a.department_name ?? '-'}</div></div>
        <div><span className="text-slate-500">ผู้รับผิดชอบปัจจุบัน</span><div>{a.responsible_person ?? '-'}</div></div>
        <div><span className="text-slate-500">สถานที่ตั้ง</span><div>{a.location ?? '-'}</div></div>
      </div>
      <TransferForm asset={a} depts={depts ?? []} today={todayISO()} />
    </div>
  );
}
