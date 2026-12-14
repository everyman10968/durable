import Link from 'next/link';
import { redirect } from 'next/navigation';
import { canWrite, getCurrentUser } from '@/lib/supabase/server';
import { loadAssetOptions } from '@/lib/asset-options';
import AssetForm from '../asset-form';
import BatchForm from '../batch-form';

export default async function NewAssetPage({ searchParams }: PageProps<'/assets/new'>) {
  const sp = await searchParams;
  const batch = sp.mode === 'batch';
  const { supabase, profile } = await getCurrentUser();
  if (!canWrite(profile?.role)) redirect('/assets');
  const options = await loadAssetOptions(supabase);
  const tab = (active: boolean) =>
    `-mb-px border-b-2 px-4 py-2 ${active ? 'border-teal-600 font-medium text-teal-800' : 'border-transparent text-slate-500 hover:text-slate-800'}`;
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">เพิ่มครุภัณฑ์</h1>
      <div className="flex gap-1 border-b border-slate-200 text-sm">
        <Link href="/assets/new" className={tab(!batch)}>ทีละรายการ</Link>
        <Link href="/assets/new?mode=batch" className={tab(batch)}>หลายรายการ (ชื่อเดียวกัน)</Link>
      </div>
      {batch ? <BatchForm options={options} /> : <AssetForm options={options} />}
    </div>
  );
}
