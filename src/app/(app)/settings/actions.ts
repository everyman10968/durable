'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createClient as createSupabaseClient } from '@supabase/supabase-js';
import { requireLevel } from '@/lib/supabase/server';
import { MERGEABLE, isMasterKey, masterDef } from '@/lib/master-data';
import { TYPE_CODE_RE, normCode, formNum, formText } from '@/lib/data';

export type FormState = { error?: string; ok?: string } | undefined;

export async function saveMaster(_: FormState, f: FormData): Promise<FormState> {
  const entity = String(f.get('_entity') ?? '');
  if (!isMasterKey(entity)) return { error: 'ไม่รู้จักตาราง' };
  const def = masterDef(entity);
  const { supabase } = await requireLevel(3);

  const record: Record<string, unknown> = {};
  for (const fld of def.fields) {
    if (fld.type === 'bool') record[fld.key] = f.get(fld.key) === 'on';
    else if (fld.type === 'number' || fld.type === 'ref') record[fld.key] = formNum(f, fld.key);
    else record[fld.key] = formText(f, fld.key);
    if (fld.required && (record[fld.key] === null || record[fld.key] === '')) return { error: `กรุณากรอก ${fld.label}` };
  }
  if (def.hasActive) record.active = f.get('active') === 'on';
  if (entity === 'asset_types' && record.code) {
    record.code = normCode(String(record.code));
    if (!TYPE_CODE_RE.test(String(record.code))) return { error: 'รหัสต้องเป็นตัวเลข 11 หลัก รูปแบบ xxxx-xxx-xxxx (พิมพ์ติดกันได้ ระบบใส่ขีดให้)' };
  }

  const id = formNum(f, '_id');
  const { error } = id
    ? await supabase.from(def.table).update(record).eq('id', id)
    : await supabase.from(def.table).insert(record);
  if (error) return { error: error.code === '23505' ? 'ข้อมูลนี้มีอยู่แล้ว (ซ้ำ)' : error.message };

  revalidatePath(`/settings/${entity}`);
  redirect(`/settings/${entity}?saved=1${f.get('_q') ? `&q=${encodeURIComponent(String(f.get('_q')))}` : ''}`);
}

export async function deleteMaster(f: FormData) {
  const entity = String(f.get('_entity') ?? '');
  if (!isMasterKey(entity)) return;
  const def = masterDef(entity);
  const { supabase } = await requireLevel(4);
  const id = formNum(f, '_id');
  const { error } = await supabase.from(def.table).delete().eq('id', id!);
  const msg = error
    ? error.code === '23503'
      ? 'ลบไม่ได้ เพราะมีข้อมูลอื่นใช้อยู่ ให้ปิดการใช้งานแทน'
      : error.message
    : null;
  revalidatePath(`/settings/${entity}`);
  redirect(`/settings/${entity}?${msg ? `error=${encodeURIComponent(msg)}` : 'deleted=1'}`);
}

export async function saveOrg(_: FormState, f: FormData): Promise<FormState> {
  const { supabase } = await requireLevel(3);
  const keys = ['org_name', 'section_name', 'address', 'subdistrict', 'district', 'province', 'doc_prefix', 'finance_officer',
    'supply_officer', 'supply_officer_position', 'supply_head', 'supply_head_position', 'director', 'director_position', 'asset_code_pattern'];
  const record: Record<string, unknown> = { id: 1, updated_at: new Date().toISOString() };
  for (const k of keys) record[k] = formText(f, k);
  record.capitalization_threshold = formNum(f, 'capitalization_threshold') ?? 10000;
  if (!record.org_name) return { error: 'กรุณากรอกชื่อหน่วยงาน' };
  if (!record.asset_code_pattern) record.asset_code_pattern = '{code}/{seq}';
  const { error } = await supabase.from('art_org_settings').upsert(record);
  if (error) return { error: error.message };
  revalidatePath('/settings/org');
  return { ok: 'บันทึกแล้ว' };
}

export async function saveUser(f: FormData) {
  const { supabase, user } = await requireLevel(4);
  const id = String(f.get('id') ?? '');
  const role = String(f.get('role') ?? '');
  if (!['pending', 'viewer', 'inspector', 'officer', 'admin'].includes(role)) return;
  if (id === user.id && role !== 'admin') {
    redirect('/settings/users?error=' + encodeURIComponent('ลดสิทธิ์ตัวเองไม่ได้ ป้องกันไม่ให้ระบบไม่มีผู้ดูแล'));
  }
  const { error } = await supabase
    .from('art_profiles')
    .update({ role, full_name: formText(f, 'full_name'), position: formText(f, 'position'), department_id: formNum(f, 'department_id') })
    .eq('id', id);
  revalidatePath('/settings/users');
  redirect(`/settings/users?${error ? `error=${encodeURIComponent(error.message)}` : 'saved=1'}`);
}

/** รวมข้อมูลหลักที่ซ้ำ: ย้ายทุกรายการที่อ้างถึง from ไปที่ to แล้วลบ from (ผู้ดูแลระบบ) */
export async function mergeMaster(f: FormData) {
  const entity = String(f.get('_entity') ?? '');
  if (!isMasterKey(entity) || !MERGEABLE.includes(entity)) return;
  const { supabase } = await requireLevel(4);
  const from = formNum(f, 'from');
  const to = formNum(f, 'to');
  if (!from || !to || from === to) redirect(`/settings/${entity}?edit=${from}&error=${encodeURIComponent('กรุณาเลือกรายการที่จะรวมเข้าด้วย')}`);
  const { data, error } = await supabase.rpc('art_merge_master', { p_entity: entity, p_from: from, p_to: to });
  revalidatePath(`/settings/${entity}`);
  redirect(error
    ? `/settings/${entity}?edit=${from}&error=${encodeURIComponent(error.message)}`
    : `/settings/${entity}?edit=${to}&ok=${encodeURIComponent(`รวมแล้ว ย้ายครุภัณฑ์ ${data ?? 0} รายการ`)}`);
}

const ROLES = ['pending', 'viewer', 'inspector', 'officer', 'admin'];

/** เพิ่มผู้ใช้ (ผู้ดูแลระบบ): กำหนดสิทธิ์ตามอีเมล ถ้ายังไม่มีบัญชีเก็บเป็นคำเชิญ
 *  ถ้าใส่รหัสผ่านเริ่มต้น สร้างบัญชีให้เลย (ผ่านการสมัครปกติ ไม่ใช้ service_role key) */
export async function addUser(f: FormData) {
  const { supabase } = await requireLevel(4);
  const back = (q: string) => redirect(`/settings/users?${q}`);
  const email = String(f.get('email') ?? '').trim().toLowerCase();
  const role = String(f.get('role') ?? 'viewer');
  const password = String(f.get('password') ?? '');
  if (!ROLES.includes(role)) return back(`error=${encodeURIComponent('สิทธิ์ไม่ถูกต้อง')}`);
  if (password && password.length < 8) return back(`error=${encodeURIComponent('รหัสผ่านเริ่มต้นต้องยาวอย่างน้อย 8 ตัวอักษร')}`);
  const fullName = formText(f, 'full_name');
  const { data, error } = await supabase.rpc('art_admin_add_user', {
    p_email: email, p_full_name: fullName ?? '', p_position: formText(f, 'position') ?? '',
    p_department_id: formNum(f, 'department_id'), p_role: role,
  });
  if (error) return back(`error=${encodeURIComponent(error.message)}`);

  let msg = data === 'updated' ? `${email} มีอยู่ในระบบแล้ว ปรับสิทธิ์ให้แล้ว`
    : data === 'linked' ? `${email} มีบัญชีจากระบบอื่นในโปรเจกต์เดียวกันอยู่แล้ว เพิ่มเข้าระบบนี้แล้ว ใช้รหัสผ่านเดิมเข้าสู่ระบบได้เลย`
    : `เพิ่ม ${email} แล้ว ให้ไปสมัครด้วยอีเมลนี้ที่หน้าเข้าสู่ระบบ จะได้สิทธิ์ทันที`;
  if (data === 'invited' && password) {
    // client แยกที่ไม่เก็บ session เพื่อไม่ให้ผู้ดูแลถูกสลับเป็นผู้ใช้ใหม่
    const anon = createSupabaseClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
    const { data: su, error: se } = await anon.auth.signUp({ email, password, options: { data: { full_name: fullName ?? email } } });
    if (se) msg = `บันทึกสิทธิ์แล้ว แต่สร้างบัญชีไม่สำเร็จ: ${se.message} (ให้ผู้ใช้สมัครเองด้วยอีเมลนี้)`;
    else msg = su.session
      ? `สร้างบัญชี ${email} แล้ว เข้าสู่ระบบด้วยรหัสผ่านเริ่มต้นได้ทันที (แนะนำให้เปลี่ยนรหัสผ่าน)`
      : `สร้างบัญชี ${email} แล้ว ผู้ใช้ต้องกดยืนยันในอีเมลก่อน จึงเข้าสู่ระบบด้วยรหัสผ่านเริ่มต้นได้`;
  }
  revalidatePath('/settings/users');
  back(`ok=${encodeURIComponent(msg)}`);
}

/** ยกเลิกคำเชิญที่ยังไม่ได้สมัคร */
export async function deleteInvite(f: FormData) {
  const { supabase } = await requireLevel(4);
  const { error } = await supabase.from('art_user_invites').delete().eq('email', String(f.get('email') ?? ''));
  revalidatePath('/settings/users');
  redirect(`/settings/users?${error ? `error=${encodeURIComponent(error.message)}` : `ok=${encodeURIComponent('ยกเลิกคำเชิญแล้ว')}`}`);
}
