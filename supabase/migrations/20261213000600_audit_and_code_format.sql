-- ตรวจสอบความถูกต้องของข้อมูล (Audit) และปรับรูปแบบหมายเลขครุภัณฑ์เป็น xxxx.xxx.xxxx/ลำดับ
-- รันทั้งไฟล์ใน SQL Editor ครั้งเดียว (รันซ้ำได้ ไม่เสียหาย)
begin;

-- ---------------------------------------------------------------------------
-- 1) ปรับรูปแบบรหัส: 71100070014 -> 7110.007.0014 และ 71100070014/93 -> 7110.007.0014/93
--    ไม่บันทึกลง audit log ทีละแถว (กว่า 6,000 แถว) ข้อมูลเดิมยังอยู่ใน legacy
-- ---------------------------------------------------------------------------
select set_config('app.skip_audit', 'on', true);

update public.art_asset_types
   set code = regexp_replace(code, '^(\d{4})(\d{3})(\d{4})$', '\1.\2.\3')
 where code ~ '^\d{11}$';

update public.art_assets
   set asset_code = regexp_replace(asset_code, '^(\d{4})(\d{3})(\d{4})/', '\1.\2.\3/')
 where asset_code ~ '^\d{11}/';

select set_config('app.skip_audit', 'off', true);

-- ---------------------------------------------------------------------------
-- 2) รายการที่ตรวจแล้วว่าถูกต้อง (ไม่ต้องแจ้งซ้ำ)
-- ---------------------------------------------------------------------------
create table if not exists public.art_audit_acks (
  check_key  text not null,
  ref        text not null,           -- id ครุภัณฑ์ หรือคีย์ของกลุ่ม เช่น date:2013-09-16
  note       text,
  acked_by   uuid default auth.uid(),
  acked_at   timestamptz not null default now(),
  primary key (check_key, ref)
);
alter table public.art_audit_acks enable row level security;
drop policy if exists audit_acks_read on public.art_audit_acks;
drop policy if exists audit_acks_insert on public.art_audit_acks;
drop policy if exists audit_acks_delete on public.art_audit_acks;
create policy audit_acks_read on public.art_audit_acks for select to authenticated using (public.art_can_read());
create policy audit_acks_insert on public.art_audit_acks for insert to authenticated with check (public.art_can_write());
create policy audit_acks_delete on public.art_audit_acks for delete to authenticated using (public.art_can_write());
grant select, insert, delete on public.art_audit_acks to authenticated;

-- ---------------------------------------------------------------------------
-- 3) ผลตรวจทั้งหมด: grp = code | dup | typo | date | price
--    p_all = false ตรวจเฉพาะครุภัณฑ์ที่ยังใช้งาน
-- ---------------------------------------------------------------------------
drop function if exists public.art_audit(boolean, numeric);
create function public.art_audit(p_all boolean default false, p_threshold numeric default 5000)
returns table (grp text, check_key text, ref text, asset_id bigint, asset_code text, item text, detail text, acked boolean)
language sql stable security invoker set search_path = public as $$
with a as (
  select a.*, t.name type_name, t.code type_code, t.category_id type_cat,
         c.name cat_name, c.is_below_threshold, tc.name type_cat_name
    from art_assets a
    left join art_asset_types t on t.id = a.asset_type_id
    left join art_categories c on c.id = a.category_id
    left join art_categories tc on tc.id = t.category_id
   where p_all or a.status not in ('disposed', 'transferred_out')
),
med as (
  select asset_type_id, percentile_cont(0.5) within group (order by price) m, count(*) n
    from a where price > 0 group by 1 having count(*) >= 3
),
used_types as (
  select t.id, t.name, t.code,
         lower(regexp_replace(t.name, '[\s()\-_.,/]', '', 'g')) norm,
         regexp_replace(t.name, '\D', '', 'g') digits
    from art_asset_types t where exists (select 1 from a where a.asset_type_id = t.id)
),
bulk as (
  select acquired_on d, count(*) n, count(distinct asset_type_id) nt
    from a where acquired_on is not null group by 1
   having count(*) >= 50 and count(distinct asset_type_id) >= 5
),
txt as (
  select a.id, f.label, f.v from a
  cross join lateral (values ('ชื่อ/รายละเอียด', a.name_detail), ('ยี่ห้อ/รุ่น', a.brand_model), ('S/N', a.serial_no),
                             ('สถานที่ตั้ง', a.location), ('ผู้รับผิดชอบ', a.responsible_person), ('หมายเหตุ', a.remark)) f(label, v)
   where f.v is not null
),
r (grp, check_key, ref, asset_id, detail) as (
  -- เลขแปลก
  select 'code', 'code_missing', a.id::text, a.id, 'ไม่มีหมายเลขครุภัณฑ์' from a where a.asset_code is null
  union all
  select 'code', 'code_format', a.id::text, a.id, 'รูปแบบไม่ใช่ xxxx.xxx.xxxx/ลำดับ'
    from a where a.asset_code is not null and a.asset_code !~ '^\d{4}\.\d{3}\.\d{4}/\d+$'
  union all
  select 'code', 'code_type', a.id::text, a.id, 'รหัสไม่ตรงกับชื่อครุภัณฑ์ (รหัสของชื่อนี้คือ ' || coalesce(a.type_code, 'ไม่มีรหัส') || ')'
    from a where a.asset_code is not null and a.asset_type_id is not null
     and split_part(a.asset_code, '/', 1) is distinct from a.type_code
  union all
  select 'code', 'code_seq', a.id::text, a.id, 'เลขท้าย /' || split_part(a.asset_code, '/', 2) || ' ไม่ตรงกับลำดับที่บันทึก (' || coalesce(a.seq_no::text, 'ว่าง') || ')'
    from a where a.asset_code ~ '/\d+$' and split_part(a.asset_code, '/', 2)::bigint is distinct from a.seq_no
  union all
  select 'code', 'type_missing', a.id::text, a.id, 'ไม่ระบุชื่อครุภัณฑ์' from a where a.asset_type_id is null
  union all
  -- เลขซ้ำ
  select 'dup', 'dup_code', x.id::text, x.id, 'หมายเลขนี้มี ' || x.n || ' รายการ'
    from (select id, count(*) over (partition by asset_code) n from a where asset_code is not null) x where x.n > 1
  union all
  select 'dup', 'dup_serial', x.id::text, x.id, 'S/N ' || x.s || ' ซ้ำ ' || x.n || ' รายการ'
    from (select id, upper(btrim(serial_no)) s, count(*) over (partition by upper(btrim(serial_no))) n
            from a where length(btrim(serial_no)) > 3 and serial_no !~ '^[-\s0]+$') x where x.n > 1
  union all
  select 'dup', 'dup_plate', x.id::text, x.id, 'ทะเบียนรถ ' || x.p || ' ซ้ำ ' || x.n || ' รายการ'
    from (select id, btrim(plate_no) p, count(*) over (partition by btrim(plate_no)) n from a where btrim(plate_no) <> '') x where x.n > 1
  union all
  -- พิมพ์ผิด / ไม่สอดคล้อง
  select 'typo', 'type_similar', 'type:' || t1.id || '-' || t2.id, null::bigint,
         case when t1.norm = t2.norm then 'ชื่อเหมือนกันแต่รหัสต่างกัน: "' else 'ชื่อคล้ายกัน อาจพิมพ์ผิด: "' end
         || t1.name || '" (' || coalesce(t1.code, '-') || ') กับ "' || t2.name || '" (' || coalesce(t2.code, '-') || ')'
    from used_types t1 join used_types t2 on t1.id < t2.id and t1.code is distinct from t2.code
   where t1.norm = t2.norm or (t1.digits = t2.digits and similarity(t1.name, t2.name) >= 0.75)
  union all
  select 'typo', 'thai_typo', txt.id::text || ':' || txt.label, txt.id,
         txt.label || ': ' || case
           when txt.v ~ 'ํา' then 'สระอำพิมพ์แยก (ํ + า)'
           when txt.v ~ '([่้๊๋็์ัิีึืุู])\1' then 'วรรณยุกต์/สระซ้ำ'
           else 'มีช่องว่างเกิน' end || ' "' || txt.v || '"'
    from txt where txt.v ~ 'ํา' or txt.v ~ '([่้๊๋็์ัิีึืุู])\1' or txt.v ~ '^\s|\s$|\s\s'
  union all
  select 'typo', 'cat_mismatch', a.id::text, a.id,
         'หมวด "' || coalesce(a.cat_name, '-') || '" ไม่ตรงกับหมวดของชื่อครุภัณฑ์ "' || a.type_cat_name || '"'
    from a where a.type_cat is not null and a.category_id is distinct from a.type_cat
  union all
  -- วันที่แปลก
  select 'date', 'date_missing', a.id::text, a.id, 'ไม่มีวันที่ได้มา' from a where a.acquired_on is null
  union all
  select 'date', 'date_range', a.id::text, a.id,
         case when a.acquired_on > current_date then 'วันที่ได้มาอยู่ในอนาคต' else 'วันที่ได้มาเก่าผิดปกติ (ก่อน พ.ศ. 2518)' end
    from a where a.acquired_on > current_date or a.acquired_on < date '1975-01-01'
  union all
  select 'date', 'date_bulk', 'date:' || b.d, null::bigint,
         to_char(b.d, 'YYYY-MM-DD') || ' ใช้ร่วมกัน ' || b.n || ' รายการ จาก ' || b.nt || ' ชื่อครุภัณฑ์ อาจเป็นวันที่ใส่แทน'
    from bulk b
  union all
  select 'date', 'date_order', a.id::text, a.id,
         case when a.disposed_on < a.acquired_on then 'วันที่จำหน่ายก่อนวันที่ได้มา' else 'วันหมดประกันก่อนวันที่ได้มา' end
    from a where a.disposed_on < a.acquired_on or a.warranty_until < a.acquired_on
  union all
  select 'date', 'date_disposed_missing', a.id::text, a.id, 'จำหน่ายแล้วแต่ไม่มีวันที่จำหน่าย'
    from a where a.status = 'disposed' and a.disposed_on is null
  union all
  -- ราคาแปลก
  select 'price', 'price_missing', a.id::text, a.id,
         case when a.price is null then 'ไม่มีราคา' when a.price = 0 then 'ราคาเป็น 0' else 'ราคาติดลบ' end
    from a where a.price is null or a.price <= 0
  union all
  select 'price', 'price_outlier', a.id::text, a.id,
         case when a.price > m.m then 'สูงกว่า' else 'ต่ำกว่า' end || 'ราคากลางของชื่อเดียวกัน ('
         || to_char(m.m, 'FM999,999,990.00') || ' บาท จาก ' || m.n || ' รายการ) ราว '
         || round(greatest(a.price / m.m, m.m / a.price))::text || ' เท่า'
    from a join med m using (asset_type_id) where a.price > 0 and (a.price > m.m * 10 or a.price < m.m / 10)
  union all
  select 'price', 'price_threshold', a.id::text, a.id,
         case when a.is_below_threshold then 'อยู่หมวดต่ำกว่าเกณฑ์ แต่ราคาตั้งแต่ ' else 'ราคาต่ำกว่า ' end
         || to_char(p_threshold, 'FM999,990') || ' บาท'
         || case when a.is_below_threshold then '' else ' แต่ไม่ได้อยู่หมวดต่ำกว่าเกณฑ์' end
    from a where a.price > 0 and ((a.is_below_threshold and a.price >= p_threshold) or (not a.is_below_threshold and a.price < p_threshold))
  union all
  select 'price', 'price_fraction', a.id::text, a.id, 'ราคามีเศษสตางค์ อาจหารมาจากราคารวม'
    from a where a.price > 0 and (a.price * 100)::bigint % 100 not in (0, 25, 50, 75)
)
select r.grp, r.check_key, r.ref, r.asset_id, a.asset_code,
       coalesce(a.type_name, case when r.check_key = 'date_bulk' then 'วันที่ได้มา' else 'ชื่อครุภัณฑ์' end),
       r.detail, k.check_key is not null
  from r
  left join a on a.id = r.asset_id
  left join art_audit_acks k on k.check_key = r.check_key and k.ref = r.ref
$$;
grant execute on function public.art_audit(boolean, numeric) to authenticated;

-- สรุปจำนวนต่อหัวข้อ (หน้าเมนูใช้แสดงตัวเลขบนแท็บ)
drop function if exists public.art_audit_counts(boolean, numeric);
create function public.art_audit_counts(p_all boolean default false, p_threshold numeric default 5000)
returns table (grp text, check_key text, open_count bigint, acked_count bigint)
language sql stable security invoker set search_path = public as $$
  select grp, check_key, count(*) filter (where not acked), count(*) filter (where acked)
    from public.art_audit(p_all, p_threshold) group by 1, 2
$$;
grant execute on function public.art_audit_counts(boolean, numeric) to authenticated;

commit;
