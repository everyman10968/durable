-- ปีงบประมาณของครุภัณฑ์, รวมชื่อซ้ำในข้อมูลหลัก, นับจำนวนรายการ, ภาพรวมตามปีงบ
-- รันทั้งไฟล์ใน SQL Editor ครั้งเดียว (รันซ้ำได้)
begin;

-- ---------------------------------------------------------------------------
-- 1) ช่องปีงบประมาณ (พ.ศ.) กรอกเองได้ ถ้าเว้นว่างระบบคิดจากวันที่ได้มา
-- ---------------------------------------------------------------------------
alter table public.art_assets add column if not exists fiscal_year integer
  check (fiscal_year is null or fiscal_year between 2400 and 2700);
create index if not exists art_assets_fiscal_year_idx on public.art_assets (fiscal_year);

create or replace function public.art_fill_fiscal_year() returns trigger
language plpgsql as $$
begin
  if new.fiscal_year is null and new.acquired_on is not null then
    new.fiscal_year := public.art_fiscal_year(new.acquired_on);
  end if;
  return new;
end $$;
drop trigger if exists art_assets_fiscal_year on public.art_assets;
create trigger art_assets_fiscal_year before insert or update of acquired_on, fiscal_year on public.art_assets
  for each row execute function public.art_fill_fiscal_year();

select set_config('app.skip_audit', 'on', true);
update public.art_assets set fiscal_year = public.art_fiscal_year(acquired_on)
 where fiscal_year is null and acquired_on is not null;
select set_config('app.skip_audit', 'off', true);

-- view ทะเบียน: a.* ถูกขยายตอนสร้าง ต้องสร้างใหม่เพื่อให้มี fiscal_year
-- เพิ่มชื่อวิธีได้มา/แหล่งเงิน ให้หน้าทะเบียนแสดงได้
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

-- ---------------------------------------------------------------------------
-- 2) รวมข้อมูลหลัก: ย้ายทุกที่ที่อ้างถึง p_from ไปเป็น p_to แล้วลบ p_from
--    เรียกจากหน้าเว็บได้เฉพาะผู้ดูแลระบบ
-- ---------------------------------------------------------------------------
create or replace function public.art_merge_master(p_entity text, p_from integer, p_to integer)
returns integer
language plpgsql security definer set search_path = public as $$
declare
  n integer := 0;
  k integer;
begin
  if auth.uid() is not null and not public.art_is_admin() then
    raise exception 'เฉพาะผู้ดูแลระบบเท่านั้น';
  end if;
  if p_from is null or p_to is null or p_from = p_to then
    raise exception 'เลือกรายการที่จะรวมไม่ถูกต้อง';
  end if;

  if p_entity = 'departments' then
    if not exists (select 1 from art_departments where id = p_to) then raise exception 'ไม่พบรายการปลายทาง'; end if;
    update art_assets set department_id = p_to where department_id = p_from; get diagnostics k = row_count; n := n + k;
    update art_asset_movements set from_department_id = p_to where from_department_id = p_from;
    update art_asset_movements set to_department_id = p_to where to_department_id = p_from;
    update art_inspection_items set found_department_id = p_to where found_department_id = p_from;
    update art_profiles set department_id = p_to where department_id = p_from;
    delete from art_departments where id = p_from;
  elsif p_entity = 'categories' then
    if not exists (select 1 from art_categories where id = p_to) then raise exception 'ไม่พบรายการปลายทาง'; end if;
    update art_assets set category_id = p_to where category_id = p_from; get diagnostics k = row_count; n := n + k;
    update art_asset_types set category_id = p_to where category_id = p_from;
    delete from art_categories where id = p_from;
  elsif p_entity = 'acquisition_methods' then
    if not exists (select 1 from art_acquisition_methods where id = p_to) then raise exception 'ไม่พบรายการปลายทาง'; end if;
    update art_assets set acquisition_method_id = p_to where acquisition_method_id = p_from; get diagnostics k = row_count; n := n + k;
    delete from art_acquisition_methods where id = p_from;
  elsif p_entity = 'funding_sources' then
    if not exists (select 1 from art_funding_sources where id = p_to) then raise exception 'ไม่พบรายการปลายทาง'; end if;
    update art_assets set funding_source_id = p_to where funding_source_id = p_from; get diagnostics k = row_count; n := n + k;
    delete from art_funding_sources where id = p_from;
  elsif p_entity = 'vendors' then
    if not exists (select 1 from art_vendors where id = p_to) then raise exception 'ไม่พบรายการปลายทาง'; end if;
    update art_assets set vendor_id = p_to where vendor_id = p_from; get diagnostics k = row_count; n := n + k;
    update art_maintenance_records set vendor_id = p_to where vendor_id = p_from;
    delete from art_vendors where id = p_from;
  else
    raise exception 'รวมข้อมูลตารางนี้ไม่ได้';
  end if;
  return n;
end $$;
revoke execute on function public.art_merge_master(text, integer, integer) from public, anon;
grant execute on function public.art_merge_master(text, integer, integer) to authenticated;

-- รวมชื่อที่ซ้ำกันเป๊ะ (ไม่สนช่องว่าง/ตัวพิมพ์) เก็บรายการที่มีครุภัณฑ์มากที่สุด
do $$
declare
  e record;
  r record;
begin
  for e in select * from (values
      ('departments', 'art_departments', 'department_id'),
      ('categories', 'art_categories', 'category_id'),
      ('acquisition_methods', 'art_acquisition_methods', 'acquisition_method_id'),
      ('funding_sources', 'art_funding_sources', 'funding_source_id'),
      ('vendors', 'art_vendors', 'vendor_id')) v(entity, tbl, col)
  loop
    for r in execute format($q$
      with x as (
        select t.id, lower(regexp_replace(t.name, '\s', '', 'g')) norm,
               (select count(*) from art_assets a where a.%I = t.id) n
          from %I t),
      k as (select norm, (array_agg(id order by n desc, id))[1] keep from x group by norm having count(*) > 1)
      select x.id from_id, k.keep to_id from x join k using (norm) where x.id <> k.keep$q$, e.col, e.tbl)
    loop
      perform public.art_merge_master(e.entity, r.from_id, r.to_id);
    end loop;
  end loop;
end $$;

-- กันชื่อซ้ำในอนาคต
create unique index if not exists art_departments_name_uq on public.art_departments (lower(regexp_replace(name, '\s', '', 'g')));
create unique index if not exists art_categories_name_uq on public.art_categories (lower(regexp_replace(name, '\s', '', 'g')));
create unique index if not exists art_acquisition_methods_name_uq on public.art_acquisition_methods (lower(regexp_replace(name, '\s', '', 'g')));
create unique index if not exists art_funding_sources_name_uq on public.art_funding_sources (lower(regexp_replace(name, '\s', '', 'g')));
create unique index if not exists art_vendors_name_uq on public.art_vendors (lower(regexp_replace(name, '\s', '', 'g')));

-- ---------------------------------------------------------------------------
-- 3) จำนวนครุภัณฑ์ที่ใช้แต่ละรายการ แยกใช้งาน/จำหน่าย (ผู้ขาย: นับงานซ่อมด้วย)
-- ---------------------------------------------------------------------------
create or replace function public.art_master_usage(p_entity text)
returns table (id integer, in_use bigint, disposed bigint, repairs bigint)
language sql stable security invoker set search_path = public as $$
  with a as (
    select case p_entity
             when 'departments' then department_id
             when 'categories' then category_id
             when 'acquisition_methods' then acquisition_method_id
             when 'funding_sources' then funding_source_id
             when 'vendors' then vendor_id end as ref,
           status in ('disposed', 'transferred_out') as gone
      from art_assets),
  u as (
    select ref, count(*) filter (where not gone) in_use, count(*) filter (where gone) disposed, 0::bigint repairs
      from a where ref is not null group by ref
    union all
    select vendor_id, 0, 0, count(*) from art_maintenance_records
     where p_entity = 'vendors' and vendor_id is not null group by vendor_id)
  select ref, sum(in_use)::bigint, sum(disposed)::bigint, sum(repairs)::bigint from u group by ref
$$;
grant execute on function public.art_master_usage(text) to authenticated;

-- ---------------------------------------------------------------------------
-- 4) ภาพรวม: เลือกปีงบได้ (null = ทั้งหมด) + จำนวนจำหน่ายตามปีงบ
-- ---------------------------------------------------------------------------
create or replace function public.art_dashboard_stats(p_fy integer default null)
returns jsonb
language sql stable security invoker set search_path = public as $$
  with a as (
    select a.*, coalesce(a.fiscal_year, art_fiscal_year(a.acquired_on)) fy,
           a.status in ('disposed', 'transferred_out') gone,
           case when a.disposed_on is not null then art_fiscal_year(a.disposed_on) end disposed_fy
      from art_assets a),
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
    'open_repairs', (select count(*) from art_maintenance_records where status not in ('done', 'cannot_repair')),
    'repairs', (select count(*) from art_maintenance_records where p_fy is null or art_fiscal_year(reported_on) = p_fy),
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
        from a where gone and disposed_fy between art_fiscal_year(current_date) - 9 and art_fiscal_year(current_date) group by 1) x)
  )
$$;
grant execute on function public.art_dashboard_stats(integer) to authenticated;
-- ฟังก์ชันเดิม (ไม่มีพารามิเตอร์) ยังใช้ได้ผ่านค่าเริ่มต้น จึงลบตัวเก่าที่ซ้ำชื่อออก
drop function if exists public.art_dashboard_stats();

commit;
