import { Suspense } from 'react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getCurrentUser, roleLevel } from '@/lib/supabase/server';
import { ROLE_LABEL } from '@/lib/format';
import NavLinks, { type NavGroup } from '@/components/nav-links';
import PageLoading from '@/components/page-loading';
import { signOut } from '../login/actions';

const NAV: (NavGroup & { minLevel: number })[] = [
  { title: '', icon: 'home', minLevel: 1, items: [{ href: '/', label: 'ภาพรวม' }] },
  {
    title: 'ครุภัณฑ์', icon: 'box', minLevel: 1, items: [
      { href: '/assets', label: 'ทะเบียนครุภัณฑ์' },
      { href: '/assets/new', label: 'เพิ่มครุภัณฑ์', minLevel: 3 },
      { href: '/assets?issues=1', label: 'ข้อมูลที่ต้องตรวจแก้' },
      { href: '/audit', label: 'ตรวจสอบข้อมูล (Audit)' },
    ],
  },
  {
    title: 'อาคารและสิ่งปลูกสร้าง', icon: 'building', minLevel: 1, items: [
      { href: '/buildings', label: 'ทะเบียนอาคาร/สิ่งปลูกสร้าง' },
      { href: '/buildings/new', label: 'เพิ่มอาคาร/สิ่งปลูกสร้าง', minLevel: 3 },
    ],
  },
  {
    title: 'งานพัสดุ', icon: 'wrench', minLevel: 1, items: [
      { href: '/maintenance', label: 'ซ่อมบำรุง' },
      { href: '/loans', label: 'ยืม-คืน' },
      { href: '/inspections', label: 'ตรวจสอบประจำปี' },
      { href: '/disposals', label: 'จำหน่าย' },
    ],
  },
  { title: 'รายงาน', icon: 'report', minLevel: 1, items: [{ href: '/reports', label: 'รายงานทั้งหมด' }] },
  {
    title: 'ตั้งค่า', icon: 'gear', minLevel: 3, items: [
      { href: '/settings/org', label: 'ข้อมูลหน่วยงาน' },
      { href: '/settings/categories', label: 'หมวดครุภัณฑ์' },
      { href: '/settings/asset_types', label: 'ชื่อ/รหัสครุภัณฑ์' },
      { href: '/settings/departments', label: 'ฝ่าย/งาน' },
      { href: '/settings/acquisition_methods', label: 'วิธีได้มา' },
      { href: '/settings/funding_sources', label: 'แหล่งเงิน' },
      { href: '/settings/vendors', label: 'ผู้ขาย/ผู้รับจ้าง' },
      { href: '/settings/calibration_types', label: 'ประเภทสอบเทียบ' },
      { href: '/settings/checklist_items', label: 'รายการตรวจเช็ค' },
      { href: '/settings/users', label: 'ผู้ใช้งาน', minLevel: 4 },
    ],
  },
];

export default function AppLayout({ children }: LayoutProps<'/'>) {
  return (
    <div className="flex min-h-full flex-1">
      <aside className="sidebar-scroll sticky top-0 hidden h-screen w-64 shrink-0 overflow-y-auto bg-gradient-to-b from-teal-900 to-teal-950 px-3 pb-6 md:block print:hidden">
        <Brand />
        <Suspense fallback={null}>
          <Sidebar />
        </Suspense>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-slate-200 bg-white/95 px-5 py-2.5 text-sm shadow-sm backdrop-blur print:hidden">
          {/* เมนูบนจอเล็ก (แถบด้านข้างซ่อนไว้) */}
          <details className="relative md:hidden">
            <summary className="btn-secondary cursor-pointer list-none whitespace-nowrap py-1">☰ เมนู</summary>
            <div className="absolute left-0 top-full z-40 mt-2 max-h-[80vh] w-64 overflow-y-auto rounded-xl bg-teal-900 p-3 shadow-xl">
              <Suspense fallback={null}>
                <Sidebar />
              </Suspense>
            </div>
          </details>
          <Link href="/" className="font-semibold text-teal-800 md:hidden">ครุภัณฑ์</Link>
          <div className="ml-auto flex items-center gap-3">
            <Suspense fallback={<span className="h-5 w-40 animate-pulse rounded bg-slate-100" />}>
              <UserMenu />
            </Suspense>
          </div>
        </header>
        <main className="w-full flex-1 px-5 py-6">
          <Suspense fallback={<PageLoading />}>
            <AccessGate>{children}</AccessGate>
          </Suspense>
        </main>
      </div>
    </div>
  );
}

function Brand() {
  return (
    <Link href="/" className="-mx-3 mb-3 flex items-center gap-2.5 border-b border-white/10 px-5 py-4">
      <span className="grid size-9 place-items-center rounded-lg bg-teal-400/20 text-teal-200 ring-1 ring-teal-300/30">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" className="size-5" aria-hidden>
          <path d="M21 8 12 3 3 8m18 0v8l-9 5m9-13-9 5m0 8-9-5V8m9 13v-8M3 8l9 5" />
        </svg>
      </span>
      <span className="leading-tight">
        <span className="block font-semibold text-white">ระบบจัดการครุภัณฑ์</span>
        <span className="block text-xs text-teal-200/70">ทะเบียน · ซ่อม · ยืม · จำหน่าย</span>
      </span>
    </Link>
  );
}

async function Sidebar() {
  const { profile } = await getCurrentUser();
  const level = roleLevel(profile?.role);
  if (level < 1) return null;
  const groups = NAV.filter((g) => level >= g.minLevel).map((g) => ({
    title: g.title,
    icon: g.icon,
    items: g.items.filter((i) => level >= (i.minLevel ?? 0)),
  }));
  return <NavLinks groups={groups} />;
}

async function UserMenu() {
  const { user, profile } = await getCurrentUser();
  if (!user) return null;
  return (
    <>
      <span className="whitespace-nowrap text-slate-600">
        <span className="hidden sm:inline">{profile?.full_name ?? user.email}</span>
        <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-500">{ROLE_LABEL[profile?.role ?? 'pending']}</span>
      </span>
      <form action={signOut}>
        <button className="btn-secondary py-1">ออกจากระบบ</button>
      </form>
    </>
  );
}

async function AccessGate({ children }: { children: React.ReactNode }) {
  const { user, profile } = await getCurrentUser();
  if (!user) redirect('/login');
  if ((profile?.role ?? 'pending') === 'pending') {
    return (
      <div className="card mx-auto max-w-lg p-8 text-center">
        <h1 className="text-lg font-semibold">รอผู้ดูแลระบบอนุมัติสิทธิ์</h1>
        <p className="mt-2 text-sm text-slate-500">
          บัญชี {user.email} สมัครเรียบร้อยแล้ว เมื่อผู้ดูแลระบบกำหนดสิทธิ์ให้ จะเข้าดูข้อมูลครุภัณฑ์ได้
        </p>
      </div>
    );
  }
  return children;
}
