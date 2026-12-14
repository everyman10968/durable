'use client';

import { useActionState, useState } from 'react';
import { signIn, signUp } from './actions';

export default function LoginPage() {
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [inState, inAction, inPending] = useActionState(signIn, undefined);
  const [upState, upAction, upPending] = useActionState(signUp, undefined);
  const state = mode === 'in' ? inState : upState;
  const pending = mode === 'in' ? inPending : upPending;

  return (
    <main className="flex flex-1 items-center justify-center p-6">
      <div className="card w-full max-w-sm p-7">
        <h1 className="text-xl font-semibold">ระบบจัดการครุภัณฑ์</h1>
        <p className="mt-1 text-sm text-slate-500">
          {mode === 'in' ? 'เข้าสู่ระบบด้วยบัญชีของหน่วยงาน' : 'สมัครใช้งาน (ต้องรอผู้ดูแลอนุมัติสิทธิ์)'}
        </p>
        <form action={mode === 'in' ? inAction : upAction} className="mt-6 space-y-4">
          {mode === 'up' && (
            <div>
              <label className="label" htmlFor="full_name">ชื่อ-นามสกุล</label>
              <input className="input" id="full_name" name="full_name" required />
            </div>
          )}
          <div>
            <label className="label" htmlFor="email">อีเมล</label>
            <input className="input" id="email" name="email" type="email" autoComplete="email" required />
          </div>
          <div>
            <label className="label" htmlFor="password">รหัสผ่าน</label>
            <input className="input" id="password" name="password" type="password"
              autoComplete={mode === 'in' ? 'current-password' : 'new-password'} required />
          </div>
          {state?.error && <p className="text-sm text-red-600">{state.error}</p>}
          {state?.message && <p className="text-sm text-teal-700">{state.message}</p>}
          <button className="btn-primary w-full" disabled={pending}>
            {pending ? 'กำลังดำเนินการ…' : mode === 'in' ? 'เข้าสู่ระบบ' : 'สมัครใช้งาน'}
          </button>
        </form>
        <button type="button" onClick={() => setMode(mode === 'in' ? 'up' : 'in')}
          className="mt-4 w-full text-center text-sm text-teal-700 hover:underline">
          {mode === 'in' ? 'ยังไม่มีบัญชี? สมัครใช้งาน' : 'มีบัญชีแล้ว? เข้าสู่ระบบ'}
        </button>
      </div>
    </main>
  );
}
