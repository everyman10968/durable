-- แยกอาคารและสิ่งปลูกสร้างออกจากครุภัณฑ์ (เมนูของตัวเอง, เลขทะเบียนกรอกเอง)
-- 1) art_assets.is_building + หมวดใหม่ "อาคารและสิ่งปลูกสร้าง" ย้ายรายการหมวดก่อสร้างที่ไม่มีหมายเลข
-- 2) หมวดมีตัวเลือก code_required (ไม่เตือน "ไม่มีหมายเลข")
-- 3) ทะเบียน/Audit/ภาพรวม/ค่าเสื่อม แยกอาคารออก
-- รันซ้ำได้
begin;

alter table public.art_assets add column if not exists is_building boolean not null default false;
comment on column public.art_assets.is_building is 'อาคาร/สิ่งปลูกสร้าง (แสดงในเมนูอาคาร ไม่ปนกับครุภัณฑ์)';
create index if not exists art_assets_is_building_idx on public.art_assets (is_building) where is_building;

alter table public.art_categories add column if not exists code_required boolean not null default true;
comment on column public.art_categories.code_required is 'ต้องมีหมายเลข (false = ไม่เตือนเมื่อไม่มีหมายเลข)';

-- หมวดใหม่ ใช้อายุ/อัตราค่าเสื่อมเริ่มต้นตามหมวดก่อสร้าง (แก้ได้ในหน้าตั้งค่า)
insert into public.art_categories (name, useful_life_min, useful_life_max, useful_life_years,
       depreciation_rate_min, depreciation_rate_max, is_below_threshold, is_depreciable, code_required)
select 'อาคารและสิ่งปลูกสร้าง', c.useful_life_min, c.useful_life_max, c.useful_life_years,
       c.depreciation_rate_min, c.depreciation_rate_max, false, true, false
  from public.art_categories c
 where c.name = 'ก่อสร้าง'
   and not exists (select 1 from public.art_categories where name = 'อาคารและสิ่งปลูกสร้าง');
update public.art_categories set code_required = false where name = 'อาคารและสิ่งปลูกสร้าง';

select set_config('app.skip_audit', 'on', true);
with bc as (select id from public.art_categories where name = 'อาคารและสิ่งปลูกสร้าง'),
     cc as (select id from public.art_categories where name = 'ก่อสร้าง'),
     moved as (
       update public.art_assets a
          set category_id = (select id from bc), is_building = true,
              data_issues = array_remove(a.data_issues, 'ไม่มีหมายเลขครุภัณฑ์')
        where a.category_id = (select id from cc) and a.asset_code is null
       returning a.asset_type_id)
update public.art_asset_types t
   set category_id = (select id from bc)
 where t.category_id = (select id from cc) and t.code is null
   and t.id in (select asset_type_id from moved);
update public.art_assets a set is_building = true
  from public.art_categories c
 where c.id = a.category_id and c.name = 'อาคารและสิ่งปลูกสร้าง' and not a.is_building;
select set_config('app.skip_audit', 'off', true);

-- view ทะเบียน (a.* ต้องสร้างใหม่ให้มี is_building)
drop view if exists public.art_asset_register;
create view public.art_asset_register
with (security_invoker = true) as
select
  a.*,
  t.name as type_name,
  t.code as type_code,
  c.name as category_name,
  d.name as department_name,
  m.name as acquisition_method_name,
  s.name as funding_source_name,
  public.art_fiscal_year(a.acquired_on) as acquired_fiscal_year,
  c.useful_life_years,
  c.code_required,
  case
    when a.price is null or a.acquired_on is null or not c.is_depreciable or c.is_below_threshold
      or coalesce(c.useful_life_years, 0) = 0 then null
    else round(a.price / c.useful_life_years, 2)
  end as annual_depreciation,
  case
    when a.price is null or a.acquired_on is null or not c.is_depreciable or c.is_below_threshold
      or coalesce(c.useful_life_years, 0) = 0 then null
    else round(least(a.price,
      a.price / c.useful_life_years * ((current_date - a.acquired_on) / 365.25)), 2)
  end as accumulated_depreciation,
  case
    when a.price is null or a.acquired_on is null or not c.is_depreciable or c.is_below_threshold
      or coalesce(c.useful_life_years, 0) = 0 then a.price
    else round(greatest(0, a.price -
      a.price / c.useful_life_years * ((current_date - a.acquired_on) / 365.25)), 2)
  end as book_value
from public.art_assets a
left join public.art_asset_types t on t.id = a.asset_type_id
left join public.art_categories c on c.id = a.category_id
left join public.art_departments d on d.id = a.department_id
left join public.art_acquisition_methods m on m.id = a.acquisition_method_id
left join public.art_funding_sources s on s.id = a.funding_source_id;

grant select on public.art_asset_register to authenticated;

-- ค่าเสื่อม: เพิ่มคอลัมน์ is_building ให้แยกรายงาน
-- ค่าเสื่อมราคาแบบเส้นตรง คิดรายวัน ณ สิ้นปีงบประมาณ (30 ก.ย.)
drop function if exists public.art_depreciation_report(integer);
create function public.art_depreciation_report(p_fy integer)
returns table (
  asset_id bigint,
  register_no integer,
  asset_code text,
  type_name text,
  category_name text,
  department_name text,
  acquired_on date,
  price numeric,
  useful_life numeric,
  annual_rate numeric,
  depreciation_this_year numeric,
  accumulated numeric,
  book_value numeric,
  status public.art_asset_status,
  is_building boolean
)
language sql stable security invoker set search_path = public as $$
  with b as (
    select make_date(p_fy - 543 - 1, 10, 1) as fy_start, make_date(p_fy - 543, 9, 30) as fy_end
  ),
  x as (
    select a.*, t.name as type_name, c.name as category_name, d.name as department_name,
      c.useful_life_years as life, b.fy_start, b.fy_end,
      least(b.fy_end, coalesce(a.disposed_on, b.fy_end)) as end_on
    from art_assets a
    cross join b
    join art_categories c on c.id = a.category_id
    left join art_asset_types t on t.id = a.asset_type_id
    left join art_departments d on d.id = a.department_id
    where a.price is not null and a.price > 0 and a.acquired_on is not null
      and a.acquired_on <= b.fy_end
      and (a.disposed_on is null or a.disposed_on >= b.fy_start)
      and c.is_depreciable and not c.is_below_threshold and coalesce(c.useful_life_years, 0) > 0
  ),
  y as (
    select x.*,
      least(x.price, x.price / x.life * greatest(0, (x.end_on - x.acquired_on + 1)) / 365.0) as acc_end,
      least(x.price, x.price / x.life * greatest(0, (x.fy_start - x.acquired_on)) / 365.0) as acc_start
    from x
  )
  select id, register_no, asset_code, type_name, category_name, department_name, acquired_on, price, life,
    round(100.0 / life, 2),
    round(greatest(0, acc_end - acc_start), 2),
    round(acc_end, 2),
    round(price - acc_end, 2),
    status,
    is_building
  from y
  order by category_name, register_no
$$;
grant execute on function public.art_depreciation_report(integer) to authenticated;


-- Audit: ไม่ตรวจอาคาร, ไม่เตือน "ไม่มีหมายเลข" ในหมวดที่ไม่ต้องมี
-- ตรวจรูปแบบใหม่ + กรองคู่ชื่อก่อนเทียบความคล้าย (เร็วขึ้น)
create or replace function public.art_audit(p_all boolean default false, p_threshold numeric default 5000)
returns table (grp text, check_key text, ref text, asset_id bigint, asset_code text, item text, detail text, acked boolean)
language sql stable security invoker set search_path = public as $$
with a as (
  select a.*, t.name type_name, t.code type_code, t.category_id type_cat,
         c.name cat_name, c.is_below_threshold, coalesce(c.code_required, true) cat_code_required, tc.name type_cat_name
    from art_assets a
    left join art_asset_types t on t.id = a.asset_type_id
    left join art_categories c on c.id = a.category_id
    left join art_categories tc on tc.id = t.category_id
   where (p_all or a.status not in ('disposed', 'transferred_out')) and not a.is_building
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
  select 'code', 'code_missing', a.id::text, a.id, 'ไม่มีหมายเลขครุภัณฑ์' from a where a.asset_code is null and a.cat_code_required
  union all
  select 'code', 'code_format', a.id::text, a.id, 'รูปแบบไม่ใช่ xxxx-xxx-xxxx/ลำดับ'
    from a where a.asset_code is not null and a.asset_code !~ '^\d{4}-\d{3}-\d{4}/\d+$'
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
                          and t1.digits = t2.digits and left(t1.norm, 5) = left(t2.norm, 5)  -- กรองก่อนเทียบ similarity (เร็วขึ้นราว 4 เท่า)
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

-- ภาพรวม: ครุภัณฑ์ไม่รวมอาคาร + สรุปอาคารแยก
create or replace function public.art_dashboard_stats(p_fy integer default null)
returns jsonb
language sql stable security invoker set search_path = public as $$
  with all_a as (
    select a.*, coalesce(a.fiscal_year, art_fiscal_year(a.acquired_on)) fy,
           a.status in ('disposed', 'transferred_out') gone,
           case when a.disposed_on is not null then art_fiscal_year(a.disposed_on) end disposed_fy
      from art_assets a),
  a as (select * from all_a where not is_building),
  b as (select * from all_a where is_building),
  bsel as (select * from b where p_fy is null or b.fy = p_fy),
  sel as (select * from a where p_fy is null or a.fy = p_fy)
  select jsonb_build_object(
    'fy', p_fy,
    'total', (select count(*) from a),
    'in_use', (select count(*) from a where not gone),
    'in_use_value', (select coalesce(sum(price), 0) from a where not gone),
    'acquired', (select count(*) from sel),
    'acquired_value', (select coalesce(sum(price), 0) from sel),
    'disposed', (select count(*) from a where gone and (p_fy is null or disposed_fy = p_fy)),
    'disposed_value', (select coalesce(sum(price), 0) from a where gone and (p_fy is null or disposed_fy = p_fy)),
    'disposed_no_date', (select count(*) from a where gone and disposed_on is null),
    'issues', (select count(*) from a where cardinality(data_issues) > 0),
    'open_repairs', (select count(*) from art_maintenance_records m join a on a.id = m.asset_id where m.status not in ('done', 'cannot_repair')),
    'repairs', (select count(*) from art_maintenance_records m join a on a.id = m.asset_id where p_fy is null or art_fiscal_year(m.reported_on) = p_fy),
    'by_status', (select coalesce(jsonb_agg(x order by x.n desc), '[]') from (
        select status, count(*) as n, coalesce(sum(price), 0) as value from sel group by status) x),
    'by_category', (select coalesce(jsonb_agg(x order by x.value desc), '[]') from (
        select coalesce(c.name, 'ไม่ระบุ') as name, count(*) as n, coalesce(sum(s.price), 0) as value
        from sel s left join art_categories c on c.id = s.category_id
        where not s.gone group by 1) x),
    'by_department', (select coalesce(jsonb_agg(x order by x.n desc), '[]') from (
        select coalesce(d.name, 'ไม่ระบุ') as name, count(*) as n, coalesce(sum(s.price), 0) as value
        from sel s left join art_departments d on d.id = s.department_id
        where not s.gone group by 1 order by 2 desc limit 10) x),
    'by_fiscal_year', (select coalesce(jsonb_agg(x order by x.fy), '[]') from (
        select fy, count(*) as n, coalesce(sum(price), 0) as value
        from a where fy between art_fiscal_year(current_date) - 9 and art_fiscal_year(current_date) group by 1) x),
    'disposed_by_fiscal_year', (select coalesce(jsonb_agg(x order by x.fy), '[]') from (
        select disposed_fy fy, count(*) as n, coalesce(sum(price), 0) as value
        from a where gone and disposed_fy between art_fiscal_year(current_date) - 9 and art_fiscal_year(current_date) group by 1) x),
    -- อาคารและสิ่งปลูกสร้าง แยกจากครุภัณฑ์
    'buildings', jsonb_build_object(
      'in_use', (select count(*) from b where not gone),
      'in_use_value', (select coalesce(sum(price), 0) from b where not gone),
      'acquired', (select count(*) from bsel),
      'acquired_value', (select coalesce(sum(price), 0) from bsel),
      'by_fiscal_year', (select coalesce(jsonb_agg(x order by x.fy), '[]') from (
          select fy, count(*) as n, coalesce(sum(price), 0) as value
          from b where fy between art_fiscal_year(current_date) - 9 and art_fiscal_year(current_date) group by 1) x))
  )
$$;
grant execute on function public.art_dashboard_stats(integer) to authenticated;

commit;
