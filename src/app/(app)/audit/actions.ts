'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireLevel } from '@/lib/supabase/server';
import { formText } from '@/lib/data';

/** ทำเครื่องหมายว่าตรวจแล้วถูกต้อง / ยกเลิกเครื่องหมาย (เจ้าหน้าที่พัสดุขึ้นไป) */
export async function toggleAck(f: FormData) {
  const { supabase } = await requireLevel(3);
  const checkKey = formText(f, 'check_key');
  const ref = formText(f, 'ref');
  const back = formText(f, 'back') ?? '/audit';
  const safeBack = back.startsWith('/audit') ? back : '/audit';
  if (!checkKey || !ref) redirect(safeBack);
  const { error } = f.get('undo')
    ? await supabase.from('art_audit_acks').delete().eq('check_key', checkKey).eq('ref', ref)
    : await supabase.from('art_audit_acks').upsert({ check_key: checkKey, ref, note: formText(f, 'note') });
  revalidatePath('/audit');
  const sep = safeBack.includes('?') ? '&' : '?';
  redirect(error ? `${safeBack}${sep}error=${encodeURIComponent(error.message)}` : safeBack);
}
