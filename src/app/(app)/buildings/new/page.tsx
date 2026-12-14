import { redirect } from 'next/navigation';
import { canWrite, getCurrentUser } from '@/lib/supabase/server';
import { loadAssetOptions } from '@/lib/asset-options';
import AssetForm from '../../assets/asset-form';

export default async function NewBuildingPage() {
  const { supabase, profile } = await getCurrentUser();
  if (!canWrite(profile?.role)) redirect('/buildings');
  const options = await loadAssetOptions(supabase);
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">เพิ่มอาคาร/สิ่งปลูกสร้าง</h1>
      <p className="text-sm text-slate-500">อาคาร ถนน บ้านพัก งานต่อเติม/ปรับปรุง ไม่ใช้หมายเลขครุภัณฑ์ (เลขทะเบียนกรอกเองได้ถ้ามี)</p>
      <AssetForm options={options} building />
    </div>
  );
}
