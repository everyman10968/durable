import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { io } from 'next/cache';
import { redirect } from 'next/navigation';

export async function createClient() {
  const cookieStore = await cookies();
  // Supabase auth อ่านเวลาปัจจุบัน (ตรวจอายุ token): ต้องไม่รันตอน prerender
  await io();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
          } catch {
            // เรียกจาก Server Component: proxy จะเป็นผู้ refresh session แทน
          }
        },
      },
    },
  );
}

export type Role = 'pending' | 'viewer' | 'inspector' | 'officer' | 'admin';

const LEVEL: Record<Role, number> = { pending: 0, viewer: 1, inspector: 2, officer: 3, admin: 4 };
export const roleLevel = (role?: Role | string | null) => LEVEL[(role ?? 'pending') as Role] ?? 0;

export async function getCurrentUser() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) return { supabase, user: null, profile: null };
  const { data: profile } = await supabase
    .from('art_profiles')
    .select('id, email, full_name, role, department_id')
    .eq('id', userId)
    .single();
  return { supabase, user: { id: userId, email: data.claims.email as string | undefined }, profile };
}

export const canWrite = (role?: Role | null) => roleLevel(role) >= 3;

/** ใช้ในหน้า/Server Action ที่ต้องมีสิทธิ์ขั้นต่ำ */
export async function requireLevel(min: number) {
  const ctx = await getCurrentUser();
  if (!ctx.user) redirect('/login');
  if (roleLevel(ctx.profile?.role) < min) redirect('/');
  return ctx as typeof ctx & { user: NonNullable<typeof ctx.user> };
}
