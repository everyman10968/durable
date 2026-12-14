'use client';

import { useActionState } from 'react';
import { keepForm } from '@/lib/keep-form';

type State = { error?: string } | undefined;

/** ฟอร์มที่เรียก Server Action และแสดงข้อผิดพลาด/สถานะกำลังบันทึก */
export default function ActionForm({
  action,
  children,
  submit = 'บันทึก',
  className = 'card p-5',
}: {
  action: (prev: State, f: FormData) => Promise<State>;
  children: React.ReactNode;
  submit?: string;
  className?: string;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  return (
    <form onSubmit={keepForm(formAction)} className={className}>
      {children}
      {state?.error && <p className="mt-3 text-sm text-red-600">{state.error}</p>}
      <button className="btn-primary mt-4" disabled={pending}>{pending ? 'กำลังบันทึก…' : submit}</button>
    </form>
  );
}

export function F({ label, wide, children }: { label: string; wide?: boolean; children: React.ReactNode }) {
  return (
    <div className={wide ? 'sm:col-span-2' : ''}>
      <span className="label">{label}</span>
      {children}
    </div>
  );
}
