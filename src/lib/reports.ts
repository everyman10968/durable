import { createClient } from '@/lib/supabase/server';
import { fetchAll } from '@/lib/data';

export type RegRow = {
  id: number; register_no: number; asset_code: string | null; type_name: string | null; type_code: string | null;
  category_id: number | null; category_name: string | null; department_id: number | null; department_name: string | null;
  brand_model: string | null; serial_no: string | null; acquired_on: string | null; acquired_fiscal_year: number | null; fiscal_year: number | null;
  price: number | null; status: string; location: string | null; responsible_person: string | null;
  acquisition_text: string | null; document_no: string | null; useful_life_years: number | null;
  accumulated_depreciation: number | null; book_value: number | null; disposed_on: string | null;
};

const REG_COLS = 'id, register_no, asset_code, type_name, type_code, category_id, category_name, department_id, department_name, brand_model, serial_no, acquired_on, acquired_fiscal_year, fiscal_year, price, status, location, responsible_person, acquisition_text, document_no, useful_life_years, accumulated_depreciation, book_value, disposed_on';

type Filter = { batch?: string | null; category?: number | null; department?: number | null; fy?: number | null; status?: 'in_use' | 'all' | string; building?: boolean | null }; // building: null = ทั้งครุภัณฑ์และอาคาร

export async function loadRegister(f: Filter = {}) {
  const supabase = await createClient();
  return fetchAll<RegRow>(() => {
    let q = supabase.from('art_asset_register').select(REG_COLS);
    if (f.building !== null) q = q.eq('is_building', f.building ?? false);
    if (f.category) q = q.eq('category_id', f.category);
    if (f.department) q = q.eq('department_id', f.department);
    if (f.fy) q = q.eq('fiscal_year', f.fy);
    if (f.batch) q = q.eq('batch_id', f.batch);
    if (!f.status || f.status === 'in_use') q = q.not('status', 'in', '(disposed,transferred_out)');
    else if (f.status !== 'all') q = q.eq('status', f.status);
    return q.order('type_code').order('seq_no').order('id');
  });
}

export async function loadOrg() {
  const supabase = await createClient();
  const { data } = await supabase.from('art_org_settings').select('*').eq('id', 1).maybeSingle();
  return data;
}

export async function loadLookups() {
  const supabase = await createClient();
  const [c, d] = await Promise.all([
    supabase.from('art_categories').select('id, name').order('name'),
    supabase.from('art_departments').select('id, name').order('name'),
  ]);
  return {
    categories: (c.data ?? []).map((x) => ({ value: x.id, label: x.name })),
    departments: (d.data ?? []).map((x) => ({ value: x.id, label: x.name })),
  };
}

export function groupBy<T, K>(rows: T[], key: (r: T) => K) {
  const m = new Map<K, T[]>();
  for (const r of rows) {
    const k = key(r);
    const arr = m.get(k);
    if (arr) arr.push(r);
    else m.set(k, [r]);
  }
  return m;
}

export const sum = <T,>(rows: T[], f: (r: T) => number | null | undefined) => rows.reduce((s, r) => s + Number(f(r) ?? 0), 0);
