'use server';

// งานพัสดุ: ซ่อมบำรุง ยืม-คืน โอนย้าย จำหน่าย
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireLevel } from '@/lib/supabase/server';
import { formNum, formText, todayISO } from '@/lib/data';

export type FormState = { error?: string } | undefined;

const back = (path: string, msg?: string) => redirect(`${path}${path.includes('?') ? '&' : '?'}${msg ? `error=${encodeURIComponent(msg)}` : 'saved=1'}`);

// ---------- ซ่อมบำรุง ----------
export async function saveMaintenance(_: FormState, f: FormData): Promise<FormState> {
  const { supabase, user } = await requireLevel(3);
  const id = formNum(f, 'id');
  const assetId = formNum(f, 'asset_id');
  if (!assetId) return { error: 'กรุณาเลือกครุภัณฑ์' };
  const status = formText(f, 'status') ?? 'reported';
  const kind = formText(f, 'kind') ?? 'repair';
  const record = {
    asset_id: assetId,
    kind,
    status,
    reported_on: formText(f, 'reported_on') ?? todayISO(),
    reported_by: formText(f, 'reported_by'),
    symptom: formText(f, 'symptom'),
    cause: formText(f, 'cause'),
    action_taken: formText(f, 'action_taken'),
    cost: formNum(f, 'cost'),
    vendor_id: formNum(f, 'vendor_id'),
    technician: formText(f, 'technician'),
    completed_on: formText(f, 'completed_on') ?? (['done', 'cannot_repair'].includes(status) ? todayISO() : null),
    next_due_on: formText(f, 'next_due_on'),
    note: formText(f, 'note'),
  };
  const { error } = id
    ? await supabase.from('art_maintenance_records').update(record).eq('id', id)
    : await supabase.from('art_maintenance_records').insert({ ...record, created_by: user.id });
  if (error) return { error: error.message };

  // ปรับสถานะครุภัณฑ์ตามงานซ่อม
  if (kind === 'repair') {
    const { data: a } = await supabase.from('art_assets').select('status').eq('id', assetId).single();
    let next: string | null = null;
    if (['reported', 'assessing', 'in_progress', 'sent_out'].includes(status) && a?.status === 'active') next = 'repairing';
    if (status === 'done' && ['repairing', 'broken'].includes(a?.status ?? '')) next = 'active';
    if (status === 'cannot_repair' && ['repairing', 'active'].includes(a?.status ?? '')) next = 'broken';
    if (next) await supabase.from('art_assets').update({ status: next, updated_by: user.id }).eq('id', assetId);
  }
  revalidatePath('/maintenance');
  back('/maintenance');
}

// ---------- ยืม-คืน ----------
export async function saveLoan(_: FormState, f: FormData): Promise<FormState> {
  const { supabase, user } = await requireLevel(3);
  const assetId = formNum(f, 'asset_id');
  if (!assetId) return { error: 'กรุณาเลือกครุภัณฑ์' };
  const borrower = formText(f, 'borrower_name');
  if (!borrower) return { error: 'กรุณากรอกชื่อผู้ยืม' };
  const { data: busy } = await supabase.from('art_loans').select('id').eq('asset_id', assetId).in('status', ['approved', 'on_loan', 'overdue']).limit(1);
  if (busy?.length) return { error: 'ครุภัณฑ์นี้ถูกยืมอยู่ ยังไม่ได้คืน' };
  const { error } = await supabase.from('art_loans').insert({
    asset_id: assetId,
    borrower_name: borrower,
    borrower_org: formText(f, 'borrower_org'),
    purpose: formText(f, 'purpose'),
    loan_type: formText(f, 'loan_type') ?? 'internal',
    requested_on: formText(f, 'requested_on') ?? todayISO(),
    due_on: formText(f, 'due_on'),
    note: formText(f, 'note'),
    status: 'requested',
    created_by: user.id,
  });
  if (error) return { error: error.message };
  revalidatePath('/loans');
  back('/loans');
}

export async function loanAction(f: FormData) {
  const { supabase } = await requireLevel(3);
  const id = formNum(f, 'id')!;
  const op = String(f.get('op'));
  const patch: Record<string, unknown> =
    op === 'approve' ? { status: 'on_loan', approved_by: formText(f, 'approved_by'), approved_on: todayISO() }
    : op === 'reject' ? { status: 'rejected', approved_on: todayISO() }
    : op === 'return' ? { status: 'returned', returned_on: formText(f, 'returned_on') ?? todayISO(), return_condition: formText(f, 'return_condition') ?? 'ปกติ' }
    : {};
  const { error } = await supabase.from('art_loans').update(patch).eq('id', id);
  revalidatePath('/loans');
  back('/loans', error?.message);
}

// ---------- โอนย้าย/เปลี่ยนผู้รับผิดชอบ ----------
export async function saveMovement(_: FormState, f: FormData): Promise<FormState> {
  const { supabase, user } = await requireLevel(3);
  const assetId = formNum(f, 'asset_id')!;
  const { data: a } = await supabase.from('art_assets').select('department_id, responsible_person, location').eq('id', assetId).single();
  if (!a) return { error: 'ไม่พบครุภัณฑ์' };
  const toDept = formNum(f, 'to_department_id');
  const toPerson = formText(f, 'to_person');
  if (toDept === a.department_id && toPerson === a.responsible_person) return { error: 'ฝ่าย/งาน และผู้รับผิดชอบไม่เปลี่ยน' };
  const { error } = await supabase.from('art_asset_movements').insert({
    asset_id: assetId,
    moved_on: formText(f, 'moved_on') ?? todayISO(),
    from_department_id: a.department_id,
    to_department_id: toDept,
    from_person: a.responsible_person,
    to_person: toPerson,
    document_no: formText(f, 'document_no'),
    note: formText(f, 'note'),
    created_by: user.id,
  });
  if (error) return { error: error.message };
  await supabase.from('art_assets').update({
    department_id: toDept,
    responsible_person: toPerson,
    location: f.has('location') ? formText(f, 'location') : a.location,
    updated_by: user.id,
  }).eq('id', assetId);
  revalidatePath(`/assets/${assetId}`);
  back(`/assets/${assetId}`);
}

// ---------- จำหน่าย ----------
export async function markPendingDisposal(f: FormData) {
  const { supabase, user } = await requireLevel(3);
  const ids = f.getAll('asset_id').map(Number).filter(Boolean);
  if (ids.length) {
    await supabase.from('art_assets').update({ status: 'pending_disposal', updated_by: user.id }).in('id', ids).not('status', 'in', '(disposed,transferred_out)');
  }
  revalidatePath('/disposals');
  back('/disposals?tab=pending');
}

export async function saveDisposal(_: FormState, f: FormData): Promise<FormState> {
  const { supabase, user } = await requireLevel(3);
  const ids = f.getAll('asset_id').map(Number).filter(Boolean);
  if (!ids.length) return { error: 'กรุณาเลือกครุภัณฑ์อย่างน้อย 1 รายการ' };
  const method = formText(f, 'method');
  if (!method) return { error: 'กรุณาเลือกวิธีจำหน่าย' };
  const disposedOn = formText(f, 'disposed_on') ?? todayISO();
  const proceeds = formNum(f, 'proceeds');
  const rows = ids.map((asset_id, i) => ({
    asset_id,
    method,
    approved_doc_no: formText(f, 'approved_doc_no'),
    approved_on: formText(f, 'approved_on'),
    disposed_on: disposedOn,
    // จำนวนเงินที่ได้ ใส่ไว้ที่รายการแรกเมื่อจำหน่ายเป็นชุด
    proceeds: i === 0 ? proceeds : null,
    recipient: formText(f, 'recipient'),
    note: formText(f, 'note'),
    created_by: user.id,
  }));
  const { error } = await supabase.from('art_disposals').insert(rows);
  if (error) return { error: error.message };
  const { error: e2 } = await supabase.from('art_assets')
    .update({ status: method === 'transfer' ? 'transferred_out' : 'disposed', disposed_on: disposedOn, updated_by: user.id })
    .in('id', ids);
  if (e2) return { error: e2.message };
  revalidatePath('/disposals');
  back('/disposals');
}

export async function cancelPendingDisposal(f: FormData) {
  const { supabase, user } = await requireLevel(3);
  const id = formNum(f, 'asset_id')!;
  await supabase.from('art_assets').update({ status: 'broken', updated_by: user.id }).eq('id', id).eq('status', 'pending_disposal');
  revalidatePath('/disposals');
  back('/disposals?tab=pending');
}

// ---------- ลบ/ยกเลิกรายการที่บันทึกผิด (ผู้ดูแลระบบ) ----------
const DELETABLE: Record<string, string> = {
  maintenance: 'art_maintenance_records',
  loan: 'art_loans',
  movement: 'art_asset_movements',
  round: 'art_inspection_rounds',
};

export async function adminDelete(f: FormData) {
  const { supabase } = await requireLevel(4);
  const table = DELETABLE[String(f.get('kind'))];
  const id = formNum(f, 'id');
  const backTo = String(f.get('back') ?? '/');
  if (!table || !id || !backTo.startsWith('/')) return;
  const { error } = await supabase.from(table).delete().eq('id', id);
  revalidatePath(backTo.split('?')[0]);
  redirect(`${backTo}${backTo.includes('?') ? '&' : '?'}${error ? `error=${encodeURIComponent(error.message)}` : 'deleted=1'}`);
}

/** ยกเลิกการจำหน่าย: ลบรายการจำหน่าย และคืนสถานะครุภัณฑ์เป็น "รอจำหน่าย" */
export async function cancelDisposal(f: FormData) {
  const { supabase, user } = await requireLevel(4);
  const id = formNum(f, 'id')!;
  const { data: d } = await supabase.from('art_disposals').select('asset_id').eq('id', id).single();
  if (!d) back('/disposals', 'ไม่พบรายการ');
  const { error } = await supabase.from('art_disposals').delete().eq('id', id);
  if (error) back('/disposals', error.message);
  const { count } = await supabase.from('art_disposals').select('id', { count: 'exact', head: true }).eq('asset_id', d!.asset_id);
  if (!count) {
    await supabase.from('art_assets').update({ status: 'pending_disposal', disposed_on: null, updated_by: user.id }).eq('id', d!.asset_id);
  }
  revalidatePath('/disposals');
  redirect('/disposals?ok=' + encodeURIComponent('ยกเลิกการจำหน่ายแล้ว ครุภัณฑ์กลับไปอยู่ในรายการรอจำหน่าย'));
}
