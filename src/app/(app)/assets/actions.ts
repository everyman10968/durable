'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { canWrite, createClient, getCurrentUser, requireLevel } from '@/lib/supabase/server';
import { BUILDING_CATEGORY, MAX_BATCH, buildAssetCode, normCode } from '@/lib/data';

export type SaveState = { error?: string } | undefined;

const text = (f: FormData, k: string) => {
  const v = String(f.get(k) ?? '').trim();
  return v === '' ? null : v;
};
const num = (f: FormData, k: string) => {
  const v = text(f, k);
  if (v === null) return null;
  const n = Number(v.replace(/,/g, ''));
  return Number.isFinite(n) ? n : null;
};

export async function saveAsset(_: SaveState, f: FormData): Promise<SaveState> {
  const { supabase, user, profile } = await getCurrentUser();
  if (!user || !canWrite(profile?.role)) return { error: 'ไม่มีสิทธิ์แก้ไขข้อมูล' };

  const id = num(f, 'id');
  const building = f.get('is_building') === '1';
  let assetTypeId = num(f, 'asset_type_id');
  let categoryId = num(f, 'category_id');
  if (building) {
    // อาคาร: ชื่อพิมพ์เอง เก็บเป็นชื่อครุภัณฑ์ในหมวดอาคารและสิ่งปลูกสร้าง (สร้างให้ถ้ายังไม่มี)
    const name = text(f, 'building_name');
    if (!name) return { error: 'กรุณากรอกชื่ออาคาร/สิ่งปลูกสร้าง' };
    const { data: cat } = await supabase.from('art_categories').select('id').eq('name', BUILDING_CATEGORY).maybeSingle();
    if (!cat) return { error: 'ไม่พบหมวด "อาคารและสิ่งปลูกสร้าง" (ยังไม่ได้รัน migration 20261213001000)' };
    categoryId = cat.id;
    const { data: found } = await supabase.from('art_asset_types').select('id').eq('name', name).eq('category_id', cat.id).limit(1);
    if (found?.length) assetTypeId = found[0].id;
    else {
      const { data: t, error: te } = await supabase.from('art_asset_types').insert({ name, category_id: cat.id }).select('id').single();
      if (te) return { error: te.message };
      assetTypeId = t.id;
    }
  }
  if (!assetTypeId) return { error: 'กรุณาเลือกชื่อครุภัณฑ์' };

  let assetCode = text(f, 'asset_code');
  if (assetCode && !building) assetCode = normCode(assetCode);
  const seqNo = building ? null : num(f, 'seq_no');
  if (!assetCode && seqNo != null) {
    const [{ data: t }, { data: org }] = await Promise.all([
      supabase.from('art_asset_types').select('code').eq('id', assetTypeId).single(),
      supabase.from('art_org_settings').select('asset_code_pattern').eq('id', 1).maybeSingle(),
    ]);
    assetCode = buildAssetCode(org?.asset_code_pattern ?? '{code}/{seq}', t?.code, seqNo, text(f, 'acquired_on'));
  }

  const record = {
    asset_type_id: assetTypeId,
    category_id: categoryId,
    is_building: building,
    seq_no: seqNo,
    asset_code: assetCode,
    name_detail: text(f, 'name_detail'),
    brand_model: text(f, 'brand_model'),
    serial_no: text(f, 'serial_no'),
    plate_no: text(f, 'plate_no'),
    acquired_on: text(f, 'acquired_on'),
    fiscal_year: num(f, 'fiscal_year'),
    price: num(f, 'price'),
    acquisition_method_id: num(f, 'acquisition_method_id'),
    funding_source_id: num(f, 'funding_source_id'),
    vendor_id: num(f, 'vendor_id'),
    document_ref: text(f, 'document_ref'),
    document_no: text(f, 'document_no'),
    department_id: num(f, 'department_id'),
    location: text(f, 'location'),
    responsible_person: text(f, 'responsible_person'),
    status: text(f, 'status') ?? 'active',
    disposed_on: text(f, 'disposed_on'),
    warranty_until: text(f, 'warranty_until'),
    remark: text(f, 'remark'),
    ...(f.get('clear_issues') === 'on' ? { data_issues: [] } : {}),
  };

  if (record.price !== null && record.price < 0) return { error: 'ราคาต้องไม่ติดลบ' };
  if (record.fiscal_year !== null && (record.fiscal_year < 2400 || record.fiscal_year > 2700)) return { error: 'ปีงบประมาณต้องเป็น พ.ศ. 4 หลัก เช่น 2569' };

  // ตรวจหมายเลขครุภัณฑ์ซ้ำ (เฉพาะรายการใหม่ หรือเมื่อเปลี่ยนหมายเลข เพราะข้อมูลเดิมมีเลขซ้ำอยู่แล้ว)
  if (record.asset_code) {
    const { data: cur } = id ? await supabase.from('art_assets').select('asset_code').eq('id', id).single() : { data: null };
    if (!id || cur?.asset_code !== record.asset_code) {
      const dup = await findDuplicateCodes(supabase, [record.asset_code], id);
      if (dup.length) return { error: `${building ? 'เลขทะเบียน' : 'หมายเลขครุภัณฑ์'} ${record.asset_code} มีอยู่แล้ว` };
    }
  }

  if (id) {
    const { data: before } = await supabase.from('art_assets').select('department_id, responsible_person').eq('id', id).single();
    const { error } = await supabase.from('art_assets').update(record).eq('id', id);
    if (error) return { error: error.message };
    if (before && (before.department_id !== record.department_id || before.responsible_person !== record.responsible_person)) {
      await supabase.from('art_asset_movements').insert({
        asset_id: id,
        from_department_id: before.department_id,
        to_department_id: record.department_id,
        from_person: before.responsible_person,
        to_person: record.responsible_person,
        note: text(f, 'movement_note'),
        created_by: user.id,
      });
    }
    revalidatePath(`/assets/${id}`);
    redirect(`/assets/${id}`);
  }

  const { data: created, error } = await supabase
    .from('art_assets')
    .insert({ ...record, created_by: user.id })
    .select('id')
    .single();
  if (error) return { error: error.message };
  revalidatePath(building ? '/buildings' : '/assets');
  redirect(`/assets/${created.id}`);
}

/** ลำดับถัดไปของชื่อครุภัณฑ์ (ใช้สร้างหมายเลขครุภัณฑ์) */
export async function nextSeq(typeId: number): Promise<number> {
  const supabase = await createClient();
  // นับจากทุกชื่อที่ใช้รหัสเดียวกัน (migration 0500)
  const { data, error } = await supabase.rpc('art_next_seq', { p_type_id: typeId });
  if (error) throw new Error(error.message);
  return Number(data ?? 1);
}

type Supa = Awaited<ReturnType<typeof createClient>>;

/** หมายเลขครุภัณฑ์ที่มีอยู่แล้วในระบบ (ไม่นับรายการ exceptId) */
async function findDuplicateCodes(supabase: Supa, codes: string[], exceptId?: number | null) {
  const found: string[] = [];
  for (let i = 0; i < codes.length; i += 200) {
    let q = supabase.from('art_assets').select('asset_code').in('asset_code', codes.slice(i, i + 200));
    if (exceptId) q = q.neq('id', exceptId);
    const { data } = await q;
    found.push(...(data ?? []).map((d) => d.asset_code as string));
  }
  return [...new Set(found)];
}



/** เพิ่มครุภัณฑ์หลายรายการพร้อมกัน (ชุดรับเข้า) */
export async function saveBatch(_: SaveState, f: FormData): Promise<SaveState> {
  const { supabase, user } = await requireLevel(3);
  const assetTypeId = num(f, 'asset_type_id');
  if (!assetTypeId) return { error: 'กรุณาเลือกชื่อครุภัณฑ์' };
  const qty = num(f, 'qty') ?? 0;
  const start = num(f, 'start') ?? 0;
  if (!Number.isInteger(qty) || qty < 1 || qty > MAX_BATCH) return { error: `จำนวนต้องอยู่ระหว่าง 1–${MAX_BATCH}` };
  if (!Number.isInteger(start) || start < 1) return { error: 'เลขเริ่มต้นไม่ถูกต้อง' };
  const price = num(f, 'price');
  if (price !== null && price < 0) return { error: 'ราคาต้องไม่ติดลบ' };
  const fy = num(f, 'fiscal_year');
  if (fy !== null && (fy < 2400 || fy > 2700)) return { error: 'ปีงบประมาณต้องเป็น พ.ศ. 4 หลัก เช่น 2569' };

  const [{ data: t }, { data: org }] = await Promise.all([
    supabase.from('art_asset_types').select('code').eq('id', assetTypeId).single(),
    supabase.from('art_org_settings').select('asset_code_pattern').eq('id', 1).maybeSingle(),
  ]);
  if (!t?.code) return { error: 'ชื่อครุภัณฑ์นี้ยังไม่มีรหัส กรุณาใส่รหัสที่ ตั้งค่า → ชื่อ/รหัสครุภัณฑ์ ก่อน' };
  const acquiredOn = text(f, 'acquired_on');
  const pattern = org?.asset_code_pattern ?? '{code}/{seq}';
  const codes = Array.from({ length: qty }, (_, i) => buildAssetCode(pattern, t.code, start + i, acquiredOn)!);

  const dup = await findDuplicateCodes(supabase, codes);
  if (dup.length) {
    return { error: `หมายเลขครุภัณฑ์ซ้ำกับที่มีอยู่ ${dup.length} เลข: ${dup.slice(0, 5).join(', ')}${dup.length > 5 ? ' …' : ''} กรุณาเปลี่ยนเลขเริ่มต้น` };
  }

  const serials = f.getAll('item_serial').map((v) => String(v).trim() || null);
  const depts = f.getAll('item_department').map((v) => Number(v) || null);
  const locs = f.getAll('item_location').map((v) => String(v).trim() || null);
  const batchId = crypto.randomUUID();
  const common = {
    asset_type_id: assetTypeId,
    category_id: num(f, 'category_id'),
    name_detail: text(f, 'name_detail'),
    brand_model: text(f, 'brand_model'),
    acquired_on: acquiredOn,
    fiscal_year: fy,
    price,
    acquisition_method_id: num(f, 'acquisition_method_id'),
    funding_source_id: num(f, 'funding_source_id'),
    vendor_id: num(f, 'vendor_id'),
    document_ref: text(f, 'document_ref'),
    document_no: text(f, 'document_no'),
    responsible_person: text(f, 'responsible_person'),
    warranty_until: text(f, 'warranty_until'),
    remark: text(f, 'remark'),
    status: 'active',
    batch_id: batchId,
    created_by: user.id,
  };
  const defDept = num(f, 'department_id');
  const defLoc = text(f, 'location');
  const rows = codes.map((code, i) => ({
    ...common,
    seq_no: start + i,
    asset_code: code,
    serial_no: serials[i] ?? null,
    department_id: depts[i] ?? defDept,
    location: locs[i] ?? defLoc,
  }));
  // insert ครั้งเดียว: สำเร็จทั้งหมดหรือไม่บันทึกเลย
  const { error } = await supabase.from('art_assets').insert(rows);
  if (error) return { error: error.message };
  revalidatePath('/assets');
  redirect(`/assets/batch/${batchId}?saved=1`);
}

/** ลบครุภัณฑ์ทั้งชุดที่บันทึกผิด (ผู้ดูแลระบบ) */
export async function deleteBatch(f: FormData) {
  const { supabase } = await requireLevel(4);
  const batchId = String(f.get('batch_id') ?? '');
  if (!/^[0-9a-f-]{36}$/.test(batchId)) return;
  const { error } = await supabase.from('art_assets').delete().eq('batch_id', batchId);
  if (error) {
    const msg = error.code === '23503' ? 'ลบไม่ได้ เพราะบางรายการมีประวัติซ่อม/ยืม/โอนย้ายแล้ว' : error.message;
    redirect(`/assets/batch/${batchId}?error=${encodeURIComponent(msg)}`);
  }
  revalidatePath('/assets');
  redirect('/assets?ok=' + encodeURIComponent('ลบครุภัณฑ์ทั้งชุดแล้ว'));
}

/** ลบครุภัณฑ์/อาคารที่บันทึกผิดทีละรายการ (ผู้ดูแลระบบ) ประวัติโอนย้ายถูกลบตาม */
export async function deleteAsset(f: FormData) {
  const { supabase } = await requireLevel(4);
  const id = Number(f.get('id'));
  if (!Number.isInteger(id) || id <= 0) return;
  const { data: a } = await supabase.from('art_assets').select('id, asset_type_id, is_building').eq('id', id).maybeSingle();
  if (!a) redirect('/assets?error=' + encodeURIComponent('ไม่พบรายการ'));
  const { error } = await supabase.from('art_assets').delete().eq('id', id);
  if (error) {
    const msg = error.code === '23503'
      ? 'ลบไม่ได้ เพราะมีประวัติซ่อม/ยืม/ตรวจสอบประจำปี/จำหน่ายแล้ว ถ้าเลิกใช้ให้ทำเรื่องจำหน่ายแทน'
      : error.message;
    redirect(`/assets/${id}?error=${encodeURIComponent(msg)}`);
  }
  // อาคาร: ชื่อสร้างมาพร้อมรายการ ลบชื่อนั้นด้วยถ้าไม่มีรายการอื่นใช้
  if (a.is_building && a.asset_type_id) {
    const { count } = await supabase.from('art_assets').select('id', { count: 'exact', head: true }).eq('asset_type_id', a.asset_type_id);
    if (!count) await supabase.from('art_asset_types').delete().eq('id', a.asset_type_id);
  }
  const list = a.is_building ? '/buildings' : '/assets';
  revalidatePath(list);
  revalidatePath('/');
  redirect(`${list}?ok=${encodeURIComponent('ลบรายการแล้ว')}`);
}
