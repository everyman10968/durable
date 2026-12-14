import { notFound, redirect } from 'next/navigation';
import { canWrite, getCurrentUser } from '@/lib/supabase/server';
import { loadAssetOptions } from '@/lib/asset-options';
import AssetForm from '../../asset-form';

export default async function EditAssetPage({ params }: PageProps<'/assets/[id]/edit'>) {
  const { id } = await params;
  const { supabase, profile } = await getCurrentUser();
  if (!canWrite(profile?.role)) redirect(`/assets/${id}`);
  const [{ data: asset }, options] = await Promise.all([
    supabase.from('art_assets').select('*').eq('id', Number(id)).maybeSingle(),
    loadAssetOptions(supabase),
  ]);
  if (!asset) notFound();
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">{asset.is_building ? 'แก้ไขอาคาร/สิ่งปลูกสร้าง' : 'แก้ไขครุภัณฑ์'} {asset.asset_code ?? ''}</h1>
      <AssetForm asset={asset} options={options} />
    </div>
  );
}
