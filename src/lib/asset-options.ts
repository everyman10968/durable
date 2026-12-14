import type { SupabaseClient } from '@supabase/supabase-js';
import type { AssetFormOptions } from '@/app/(app)/assets/asset-form';

export async function loadAssetOptions(supabase: SupabaseClient): Promise<AssetFormOptions> {
  // Supabase API ส่งได้สูงสุด 1000 แถวต่อครั้ง: ดึงชื่อครุภัณฑ์ทีละหน้า
  const typePage = (from: number) =>
    supabase.from('art_asset_types').select('id, name, code, category_id').eq('active', true).order('name').order('id').range(from, from + 999);
  const [types1, types2, categories, departments, methods, funds, vendors, org] = await Promise.all([
    typePage(0),
    typePage(1000),
    supabase.from('art_categories').select('id, name').order('name'),
    supabase.from('art_departments').select('id, name').eq('active', true).order('name'),
    supabase.from('art_acquisition_methods').select('id, name').eq('active', true).order('id'),
    supabase.from('art_funding_sources').select('id, name').eq('active', true).order('id'),
    supabase.from('art_vendors').select('id, name').eq('active', true).order('name'),
    supabase.from('art_org_settings').select('asset_code_pattern').eq('id', 1).maybeSingle(),
  ]);
  return {
    types: [...(types1.data ?? []), ...(types2.data ?? [])],
    categories: categories.data ?? [],
    departments: departments.data ?? [],
    methods: methods.data ?? [],
    funds: funds.data ?? [],
    vendors: vendors.data ?? [],
    pattern: org.data?.asset_code_pattern ?? '{code}/{seq}',
  };
}
