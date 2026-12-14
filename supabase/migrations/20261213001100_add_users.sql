-- ผู้ดูแลระบบเพิ่มผู้ใช้ได้ (ไม่ต้องใช้ service_role key)
-- - อีเมลที่มีบัญชีอยู่แล้ว (รวมบัญชีจากระบบอื่นในโปรเจกต์เดียวกัน): กำหนดสิทธิ์ได้ทันที
-- - อีเมลที่ยังไม่มีบัญชี: เก็บเป็นคำเชิญ เมื่อคนนั้นสมัคร/ถูกสร้างบัญชี ได้สิทธิ์ตามที่กำหนดทันที ไม่ต้องรออนุมัติ
-- รันซ้ำได้
begin;

create table if not exists public.art_user_invites (
  email text primary key check (email = lower(btrim(email))),
  full_name text,
  position text,
  department_id integer references public.art_departments (id) on delete set null,
  role public.art_user_role not null default 'viewer',
  invited_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
comment on table public.art_user_invites is 'ผู้ใช้ที่ผู้ดูแลระบบเพิ่มไว้ล่วงหน้า ได้สิทธิ์ทันทีเมื่อสมัครด้วยอีเมลนี้';

alter table public.art_user_invites enable row level security;
drop policy if exists user_invites_admin on public.art_user_invites;
create policy user_invites_admin on public.art_user_invites for all to authenticated
  using (public.art_is_admin()) with check (public.art_is_admin());
grant select, insert, update, delete on public.art_user_invites to authenticated;

-- ผู้ใช้ใหม่: ถ้ามีคำเชิญ ใช้สิทธิ์/ชื่อ/ฝ่ายจากคำเชิญ แล้วลบคำเชิญ
create or replace function public.art_handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare inv public.art_user_invites;
begin
  delete from public.art_user_invites where email = lower(btrim(new.email)) returning * into inv;
  insert into public.art_profiles (id, email, full_name, position, department_id, role)
  values (new.id, new.email,
          coalesce(inv.full_name, new.raw_user_meta_data ->> 'full_name', new.email),
          inv.position, inv.department_id, coalesce(inv.role, 'pending'))
  on conflict (id) do nothing;
  return new;
end $$;

-- เพิ่ม/กำหนดสิทธิ์ผู้ใช้ตามอีเมล (ผู้ดูแลระบบ)
-- คืนค่า 'updated' = มีในระบบนี้แล้ว, 'linked' = มีบัญชีจากระบบอื่น เพิ่มเข้าระบบนี้, 'invited' = ยังไม่มีบัญชี
create or replace function public.art_admin_add_user(
  p_email text, p_full_name text, p_position text, p_department_id integer, p_role public.art_user_role)
returns text
language plpgsql security definer set search_path = public as $$
declare
  v_email text := lower(btrim(p_email));
  v_uid uuid;
begin
  if auth.uid() is not null and not public.art_is_admin() then
    raise exception 'เฉพาะผู้ดูแลระบบ';
  end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'อีเมลไม่ถูกต้อง';
  end if;

  update public.art_profiles
     set role = p_role,
         full_name = coalesce(nullif(btrim(p_full_name), ''), full_name),
         position = coalesce(nullif(btrim(p_position), ''), position),
         department_id = coalesce(p_department_id, department_id)
   where lower(email) = v_email
  returning id into v_uid;
  if v_uid is not null then
    delete from public.art_user_invites where email = v_email;
    return 'updated';
  end if;

  select id into v_uid from auth.users where lower(email) = v_email limit 1;
  if v_uid is not null then
    insert into public.art_profiles (id, email, full_name, position, department_id, role)
    values (v_uid, v_email, coalesce(nullif(btrim(p_full_name), ''), v_email), nullif(btrim(p_position), ''), p_department_id, p_role)
    on conflict (id) do update set role = excluded.role;
    delete from public.art_user_invites where email = v_email;
    return 'linked';
  end if;

  insert into public.art_user_invites (email, full_name, position, department_id, role, invited_by)
  values (v_email, nullif(btrim(p_full_name), ''), nullif(btrim(p_position), ''), p_department_id, p_role, auth.uid())
  on conflict (email) do update set full_name = excluded.full_name, position = excluded.position,
    department_id = excluded.department_id, role = excluded.role, invited_by = excluded.invited_by;
  return 'invited';
end $$;
revoke execute on function public.art_admin_add_user(text, text, text, integer, public.art_user_role) from public, anon;
grant execute on function public.art_admin_add_user(text, text, text, integer, public.art_user_role) to authenticated;

commit;
