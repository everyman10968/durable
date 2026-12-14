'use client';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';

export type NavItem = { href: string; label: string; minLevel?: number };
export type NavGroup = { title: string; icon?: IconName; items: NavItem[] };

// ไอคอนเส้น (24x24) ของแต่ละกลุ่มเมนู
const ICONS = {
  home: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1v-9.5Z',
  box: 'M21 8 12 3 3 8m18 0v8l-9 5m9-13-9 5m0 8-9-5V8m9 13v-8M3 8l9 5',
  building: 'M4 21V5a1 1 0 0 1 1-1h9a1 1 0 0 1 1 1v16M15 9h4a1 1 0 0 1 1 1v11M2 21h20M8 8h3M8 12h3M8 16h3',
  wrench: 'M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4 2.6-2.6Z',
  report: 'M9 17v-4m3 4V9m3 8v-6M5 3h14a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z',
  gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm7.4-3a7.4 7.4 0 0 0-.1-1.2l2-1.6-2-3.4-2.4 1a7.5 7.5 0 0 0-2-1.2L14.5 3h-5l-.4 2.6a7.5 7.5 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6a7.4 7.4 0 0 0 0 2.4l-2 1.6 2 3.4 2.4-1a7.5 7.5 0 0 0 2 1.2l.4 2.6h5l.4-2.6a7.5 7.5 0 0 0 2-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2Z',
} as const;
export type IconName = keyof typeof ICONS;

function Icon({ name }: { name: IconName }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" className="size-4 shrink-0" aria-hidden>
      <path d={ICONS[name]} />
    </svg>
  );
}

export default function NavLinks({ groups }: { groups: NavGroup[] }) {
  const pathname = usePathname();
  const search = useSearchParams();
  const current = pathname + (search.get('issues') ? '?issues=1' : '');

  const isActive = (href: string) => {
    if (href === '/') return pathname === '/';
    if (href.includes('?')) return current === href;
    if (href === '/assets') return pathname.startsWith('/assets') && pathname !== '/assets/new' && !search.get('issues');
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  // เมนูบนมือถืออยู่ใน <details> ให้ปิดเมื่อเลือกหน้าแล้ว
  const closeMenu = (e: React.MouseEvent<HTMLElement>) => e.currentTarget.closest('details')?.removeAttribute('open');

  return (
    <nav className="text-sm">
      {groups.map((g, gi) => {
        // กลุ่มที่มีรายการเดียวและไม่มีหัวข้อ (ภาพรวม) แสดงเป็นลิงก์พร้อมไอคอน
        const single = !g.title;
        return (
          <div key={g.title || 'root'} className={gi > 0 ? 'mt-3 border-t border-white/10 pt-3' : ''}>
            {!single && (
              <p className="flex items-center gap-2 px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-teal-300/90">
                {g.icon && <Icon name={g.icon} />}
                {g.title}
              </p>
            )}
            <ul className="space-y-0.5">
              {g.items.map((i) => {
                const on = isActive(i.href);
                return (
                  <li key={i.href}>
                    <Link
                      href={i.href}
                      onClick={closeMenu}
                      aria-current={on ? 'page' : undefined}
                      className={`flex items-center gap-2 rounded-md py-1.5 transition-colors ${single ? 'px-3' : 'pl-9 pr-3'} ${
                        on
                          ? 'bg-white/15 font-medium text-white shadow-[inset_3px_0_0_#5eead4]'
                          : 'text-teal-50/75 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      {single && g.icon && <Icon name={g.icon} />}
                      {i.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}
