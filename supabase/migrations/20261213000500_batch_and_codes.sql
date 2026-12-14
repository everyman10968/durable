-- เพิ่มครุภัณฑ์หลายรายการ (ชุดรับเข้า), เลขทะเบียนอัตโนมัติ, ตรวจหมายเลขครุภัณฑ์
begin;

-- ชุดรับเข้า: ครุภัณฑ์ที่บันทึกพร้อมกันใช้ batch_id เดียวกัน
alter table public.art_assets add column if not exists batch_id uuid;
create index if not exists art_assets_batch_idx on public.art_assets (batch_id) where batch_id is not null;
create index if not exists art_assets_code_idx on public.art_assets (asset_code);

-- เลขทะเบียน (ID ภายใน) สร้างอัตโนมัติจาก sequence
create sequence if not exists public.art_assets_register_no_seq owned by public.art_assets.register_no;
select setval('public.art_assets_register_no_seq', greatest(coalesce((select max(register_no) from public.art_assets), 0), 1));
alter table public.art_assets alter column register_no set default nextval('public.art_assets_register_no_seq');
grant usage, select on sequence public.art_assets_register_no_seq to authenticated;

-- ลำดับถัดไป: นับจากทุกชื่อครุภัณฑ์ที่ใช้รหัสเดียวกัน (ข้อมูลเดิมมีหลายชื่อใช้รหัสร่วมกัน)
create or replace function public.art_next_seq(p_type_id integer)
returns integer
language sql stable security invoker set search_path = public as $$
  select coalesce(max(a.seq_no), 0) + 1
  from art_assets a
  join art_asset_types t on t.id = a.asset_type_id
  where t.id = p_type_id
     or t.code = (select code from art_asset_types where id = p_type_id and code is not null)
$$;
grant execute on function public.art_next_seq(integer) to authenticated;

-- view ทะเบียนต้องสร้างใหม่ เพื่อให้มีคอลัมน์ batch_id (a.* ถูกขยายตอนสร้าง view)
drop view if exists public.art_asset_register;
create view public.art_asset_register
with (security_invoker = true) as
select
  a.*,
  t.name as type_name,
  t.code as type_code,
  c.name as category_name,
  d.name as department_name,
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
left join public.art_departments d on d.id = a.department_id;

grant select on public.art_asset_register to authenticated;

-- ติดป้ายข้อมูลที่ต้องตรวจแก้ (เฉพาะที่ยังใช้งาน) โดยไม่บันทึก audit
select set_config('app.skip_audit', 'on', true);

update public.art_assets
set data_issues = array_append(data_issues, 'ไม่มีหมายเลขครุภัณฑ์')
where asset_code is null
  and status not in ('disposed', 'transferred_out')
  and not ('ไม่มีหมายเลขครุภัณฑ์' = any (data_issues));

update public.art_assets a
set data_issues = array_append(a.data_issues, 'หมายเลขครุภัณฑ์ซ้ำ')
where a.status not in ('disposed', 'transferred_out')
  and a.asset_code is not null
  and not ('หมายเลขครุภัณฑ์ซ้ำ' = any (a.data_issues))
  and exists (
    select 1 from public.art_assets b
    where b.asset_code = a.asset_code and b.id <> a.id
      and b.status not in ('disposed', 'transferred_out')
  );

commit;
