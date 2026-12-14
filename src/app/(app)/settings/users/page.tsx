import { requireLevel } from '@/lib/supabase/server';
import { Flash, PageHeader, td, th, thead, tr } from '@/components/ui';
import { ROLE_LABEL, fmtDate } from '@/lib/format';
import { addUser, deleteInvite, saveUser } from '../actions';

const ROLE_HELP: Record<string, string> = {
  pending: 'ไม่เห็นข้อมูล',
  viewer: 'ดูข้อมูลและรายงาน',
  inspector: 'ดู + บันทึกผลตรวจสอบประจำปี',
  officer: 'จัดการครุภัณฑ์ งานพัสดุ และตั้งค่า',
  admin: 'ทุกอย่าง + ลบข้อมูล + จัดการผู้ใช้',
};

export default async function UsersPage({ searchParams }: PageProps<'/settings/users'>) {
  const sp = await searchParams;
  const { supabase, user } = await requireLevel(4);
  const [{ data: users }, { data: depts }, { data: invites, error: invErr }] = await Promise.all([
    supabase.from('art_profiles').select('*').order('role').order('created_at', { ascending: false }),
    supabase.from('art_departments').select('id, name').eq('active', true).order('name'),
    supabase.from('art_user_invites').select('*').order('created_at', { ascending: false }),
  ]);
  const deptName = new Map((depts ?? []).map((d) => [d.id, d.name]));

  return (
    <div className="max-w-6xl">
      <PageHeader title="ผู้ใช้งาน" sub="เพิ่มผู้ใช้ด้วยอีเมลได้เลย หรือให้สมัครเองแล้วกำหนดสิทธิ์ (ผู้สมัครเองจะรออนุมัติ)" />
      <Flash sp={sp} />

      <details className="card mb-4 p-4" open={!users?.length || undefined}>
        <summary className="cursor-pointer font-semibold">+ เพิ่มผู้ใช้</summary>
        {invErr ? (
          <p className="mt-3 text-sm text-red-600">ยังเพิ่มผู้ใช้ไม่ได้: ต้องรัน migration 20261213001100_add_users.sql ก่อน</p>
        ) : (
          <form action={addUser} className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <label className="text-sm"><span className="label">อีเมล *</span><input className="input" name="email" type="email" required /></label>
            <label className="text-sm"><span className="label">ชื่อ-นามสกุล</span><input className="input" name="full_name" /></label>
            <label className="text-sm"><span className="label">ตำแหน่ง</span><input className="input" name="position" /></label>
            <label className="text-sm"><span className="label">ฝ่าย/งาน</span>
              <select className="input" name="department_id" defaultValue="">
                <option value="">—</option>
                {depts?.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </label>
            <label className="text-sm"><span className="label">สิทธิ์</span>
              <select className="input" name="role" defaultValue="viewer">
                {Object.keys(ROLE_HELP).filter((r) => r !== 'pending').map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
              </select>
            </label>
            <label className="text-sm"><span className="label">รหัสผ่านเริ่มต้น (ไม่บังคับ)</span>
              <input className="input" name="password" type="password" minLength={8} autoComplete="new-password" placeholder="อย่างน้อย 8 ตัว" />
            </label>
            <div className="flex flex-wrap items-center gap-3 sm:col-span-2 lg:col-span-3">
              <button className="btn-primary">เพิ่มผู้ใช้</button>
              <span className="text-xs text-slate-500">
                ใส่รหัสผ่าน = สร้างบัญชีให้เลย แล้วแจ้งรหัสให้ผู้ใช้ · ไม่ใส่ = ให้ผู้ใช้สมัครเองด้วยอีเมลนี้ จะได้สิทธิ์ทันทีไม่ต้องรออนุมัติ
                · ถ้าอีเมลมีบัญชีอยู่แล้ว (รวมระบบอื่นในโปรเจกต์เดียวกัน) จะกำหนดสิทธิ์ให้ทันที
              </span>
            </div>
          </form>
        )}
      </details>

      {invites && invites.length > 0 && (
        <div className="card mb-4 overflow-x-auto">
          <p className="border-b border-slate-100 px-4 py-2 text-sm font-medium">รอสมัคร ({invites.length})</p>
          <table className="w-full text-sm">
            <tbody>
              {invites.map((i) => (
                <tr key={i.email} className={tr}>
                  <td className={td}>{i.email}</td>
                  <td className={td}>{i.full_name ?? '-'}</td>
                  <td className={td}>{i.department_id ? deptName.get(i.department_id) : '-'}</td>
                  <td className={td}>{ROLE_LABEL[i.role]}</td>
                  <td className={`${td} text-xs text-slate-400`}>{fmtDate(i.created_at)}</td>
                  <td className={`${td} text-right`}>
                    <form action={deleteInvite}><input type="hidden" name="email" value={i.email} /><button className="text-xs text-red-600 hover:underline">ยกเลิก</button></form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="card mb-4 grid gap-1 p-4 text-sm sm:grid-cols-2 lg:grid-cols-5">
        {Object.entries(ROLE_HELP).map(([r, h]) => (
          <div key={r}><span className="font-medium">{ROLE_LABEL[r]}</span><span className="block text-xs text-slate-500">{h}</span></div>
        ))}
      </div>
      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className={thead}>
            <tr><th className={th}>อีเมล</th><th className={th}>ชื่อ-นามสกุล</th><th className={th}>ตำแหน่ง</th><th className={th}>ฝ่าย/งาน</th><th className={th}>สิทธิ์</th><th className={th}>สมัครเมื่อ</th><th className={th}></th></tr>
          </thead>
          <tbody>
            {(users ?? []).map((u) => (
              <tr key={u.id} className={`${tr} ${u.role === 'pending' ? 'bg-amber-50/50' : ''}`}>
                <td className={td}>{u.email}{u.id === user.id && <span className="ml-1 text-xs text-slate-400">(คุณ)</span>}</td>
                <td className={td} colSpan={6}>
                  <form action={saveUser} className="grid items-center gap-2 lg:grid-cols-[1.3fr_1fr_1fr_1fr_auto_auto]">
                    <input type="hidden" name="id" value={u.id} />
                    <input className="input" name="full_name" defaultValue={u.full_name ?? ''} />
                    <input className="input" name="position" defaultValue={u.position ?? ''} placeholder="ตำแหน่ง" />
                    <select className="input" name="department_id" defaultValue={u.department_id ?? ''}>
                      <option value="">—</option>
                      {depts?.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                    </select>
                    <select className="input" name="role" defaultValue={u.role}>
                      {Object.keys(ROLE_HELP).map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
                    </select>
                    <span className="whitespace-nowrap text-xs text-slate-400">{fmtDate(u.created_at)}</span>
                    <button className="btn-secondary py-1.5">บันทึก</button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
