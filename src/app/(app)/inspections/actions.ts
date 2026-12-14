'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireLevel } from '@/lib/supabase/server';
import { formNum, formText } from '@/lib/data';

type State = { error?: string } | undefined;

export async function saveRound(_: State, f: FormData): Promise<State> {
  const { supabase } = await requireLevel(3);
  const id = formNum(f, 'id');
  const fy = formNum(f, 'fiscal_year');
  if (!fy) return { error: 'กรุณาระบุปีงบประมาณ' };
  const committee = String(f.get('committee') ?? '')
    .split('\n').map((l) => l.trim()).filter(Boolean)
    .map((line) => {
      const [name, position, role] = line.split('|').map((s) => s.trim());
      return { name, position: position ?? '', role: role ?? 'กรรมการ' };
    });
  const record = {
    fiscal_year: fy,
    order_no: formText(f, 'order_no'),
    order_date: formText(f, 'order_date'),
    started_on: formText(f, 'started_on'),
    reported_on: formText(f, 'reported_on'),
    status: formText(f, 'status') ?? 'draft',
    note: formText(f, 'note'),
    committee,
  };
  const res = id
    ? await supabase.from('art_inspection_rounds').update(record).eq('id', id).select('id').single()
    : await supabase.from('art_inspection_rounds').insert(record).select('id').single();
  if (res.error) return { error: res.error.code === '23505' ? `มีรอบตรวจสอบปีงบ ${fy} อยู่แล้ว` : res.error.message };
  revalidatePath('/inspections');
  redirect(`/inspections/${res.data.id}?saved=1`);
}

/** บันทึกผลตรวจทีละรายการ (เรียกจากหน้าตรวจนับ) */
export async function setInspectionResult(roundId: number, assetId: number, result: string | null, note?: string | null) {
  const { supabase, user } = await requireLevel(2);
  if (!result) {
    const { error } = await supabase.from('art_inspection_items').delete().eq('round_id', roundId).eq('asset_id', assetId);
    return { error: error?.message };
  }
  const { error } = await supabase.from('art_inspection_items').upsert(
    { round_id: roundId, asset_id: assetId, result, note: note ?? null, checked_by: user.id, checked_at: new Date().toISOString() },
    { onConflict: 'round_id,asset_id' },
  );
  return { error: error?.message };
}

/** ตั้งผลตรวจ "ปกติ" ให้ทุกรายการที่ยังไม่ได้ตรวจ ในฝ่าย/งานที่เลือก */
export async function markRestNormal(f: FormData) {
  const { supabase, user } = await requireLevel(2);
  const roundId = formNum(f, 'round_id')!;
  const dept = formNum(f, 'department_id');
  let q = supabase.from('art_assets').select('id').not('status', 'in', '(disposed,transferred_out)');
  q = dept ? q.eq('department_id', dept) : q.is('department_id', null);
  const { data: assets } = await q.limit(5000);
  const { data: done } = await supabase.from('art_inspection_items').select('asset_id').eq('round_id', roundId).limit(10000);
  const seen = new Set((done ?? []).map((d) => d.asset_id));
  const rows = (assets ?? []).filter((a) => !seen.has(a.id))
    .map((a) => ({ round_id: roundId, asset_id: a.id, result: 'normal', checked_by: user.id }));
  for (let i = 0; i < rows.length; i += 500) {
    const { error } = await supabase.from('art_inspection_items').insert(rows.slice(i, i + 500));
    if (error) redirect(`/inspections/${roundId}?department=${dept ?? 'none'}&error=${encodeURIComponent(error.message)}`);
  }
  revalidatePath(`/inspections/${roundId}`);
  redirect(`/inspections/${roundId}?department=${dept ?? 'none'}&ok=${encodeURIComponent(`ตั้งผลปกติ ${rows.length} รายการ`)}`);
}

/** นำผลตรวจไปปรับสถานะครุภัณฑ์ (ข้อ 213-214) */
export async function applyResults(f: FormData) {
  const { supabase, user } = await requireLevel(3);
  const roundId = formNum(f, 'round_id')!;
  const map: Record<string, string> = { broken: 'broken', deteriorated: 'pending_disposal', unneeded: 'pending_disposal', lost: 'lost', not_found: 'lost' };
  let changed = 0;
  for (const [result, status] of Object.entries(map)) {
    const { data } = await supabase.from('art_inspection_items').select('asset_id').eq('round_id', roundId).eq('result', result).limit(10000);
    const ids = (data ?? []).map((d) => d.asset_id);
    for (let i = 0; i < ids.length; i += 300) {
      const { data: upd } = await supabase.from('art_assets')
        .update({ status, updated_by: user.id })
        .in('id', ids.slice(i, i + 300))
        .not('status', 'in', '(disposed,transferred_out,pending_disposal)')
        .select('id');
      changed += upd?.length ?? 0;
    }
  }
  revalidatePath(`/inspections/${roundId}`);
  redirect(`/inspections/${roundId}?ok=${encodeURIComponent(`ปรับสถานะครุภัณฑ์ ${changed} รายการ`)}`);
}
