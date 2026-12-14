'use server';

import { createClient } from '@/lib/supabase/server';
import { normCode } from '@/lib/data';

export type AssetHit = {
  id: number;
  register_no: number | null;
  asset_code: string | null;
  type_name: string | null;
  department_name: string | null;
  status: string;
};

/** ค้นหาครุภัณฑ์สำหรับช่องเลือก (หมายเลขครุภัณฑ์/ชื่อ/ทะเบียนรถ/เลขเดิม) */
export async function searchAssets(q: string, includeDisposed = false): Promise<AssetHit[]> {
  const term = q.replace(/[,()"\\%]/g, ' ').trim();
  if (!term) return [];
  const supabase = await createClient();
  let query = supabase
    .from('art_asset_register')
    .select('id, register_no, asset_code, type_name, department_name, status');
  const ors = [`type_name.ilike.%${term}%`, `asset_code.ilike.%${normCode(term)}%`, `plate_no.ilike.%${term}%`];
  if (/^\d{1,9}$/.test(term)) ors.unshift(`register_no.eq.${term}`);
  query = query.or(ors.join(','));
  if (!includeDisposed) query = query.not('status', 'in', '(disposed,transferred_out)');
  const { data } = await query.order('type_code').order('seq_no').limit(20);
  return (data ?? []) as AssetHit[];
}
