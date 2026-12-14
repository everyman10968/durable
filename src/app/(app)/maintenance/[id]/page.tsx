import { notFound } from 'next/navigation';
import { requireLevel } from '@/lib/supabase/server';
import { PageHeader } from '@/components/ui';
import { todayISO } from '@/lib/data';
import MaintenanceForm from '../maintenance-form';

export default async function MaintenanceEditPage({ params, searchParams }: PageProps<'/maintenance/[id]'>) {
  const { id } = await params;
  const sp = await searchParams;
  const { supabase } = await requireLevel(3);
  const isNew = id === 'new';
  const assetParam = Number(sp.asset) || null;

  const [rec, vendors] = await Promise.all([
    isNew ? Promise.resolve(null) : supabase.from('art_maintenance_records').select('*').eq('id', Number(id)).maybeSingle().then((r) => r.data),
    supabase.from('art_vendors').select('id, name').eq('active', true).order('name').then((r) => r.data ?? []),
  ]);
  if (!isNew && !rec) notFound();
  const assetId = rec?.asset_id ?? assetParam;
  const { data: asset } = assetId
    ? await supabase.from('art_asset_register').select('id, register_no, asset_code, type_name, department_name, status').eq('id', assetId).maybeSingle()
    : { data: null };

  return (
    <div className="max-w-5xl">
      <PageHeader title={isNew ? 'แจ้งซ่อม / บันทึกงานบำรุงรักษา' : 'อัปเดตงานซ่อมบำรุง'} />
      <MaintenanceForm rec={rec} asset={asset} vendors={vendors} today={todayISO()} />
    </div>
  );
}
