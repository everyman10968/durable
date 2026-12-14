-- ผู้ใช้ที่มีอยู่ใน auth.users ก่อนสร้างตาราง art_ (เช่น โปรเจกต์ Supabase ที่ใช้ร่วมกับระบบอื่น)
-- จะไม่ผ่าน trigger art_on_auth_user_created จึงไม่มีแถวใน art_profiles: เติมให้ครบในสถานะรออนุมัติ
insert into public.art_profiles (id, email, full_name)
select u.id, u.email, coalesce(u.raw_user_meta_data ->> 'full_name', u.email)
from auth.users u
on conflict (id) do nothing;
