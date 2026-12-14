-- ระบบจัดการ: รูปแบบเลขครุภัณฑ์, รายงานค่าเสื่อมราคารายปีงบประมาณ

-- รูปแบบหมายเลขครุภัณฑ์ ใช้ตัวแปร {code} {seq} {seq4} {fy} {fy2}
alter table public.art_org_settings
  add column if not exists asset_code_pattern text not null default '{code}/{seq}';
comment on column public.art_org_settings.asset_code_pattern is
  'รูปแบบหมายเลขครุภัณฑ์: {code}=รหัสประเภท {seq}=ลำดับ {seq4}=ลำดับ 4 หลัก {fy}=ปีงบ พ.ศ. {fy2}=ปีงบ 2 หลัก';

-- ลำดับถัดไปของประเภทครุภัณฑ์
create or replace function public.art_next_seq(p_type_id integer)
returns integer
language sql stable security invoker set search_path = public as $$
  select coalesce(max(seq_no), 0) + 1 from art_assets where asset_type_id = p_type_id
$$;
grant execute on function public.art_next_seq(integer) to authenticated;

-- ค่าเสื่อมราคาแบบเส้นตรง คิดรายวัน ณ สิ้นปีงบประมาณ (30 ก.ย.)
create or replace function public.art_depreciation_report(p_fy integer)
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
  status public.art_asset_status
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
    status
  from y
  order by category_name, register_no
$$;
grant execute on function public.art_depreciation_report(integer) to authenticated;
