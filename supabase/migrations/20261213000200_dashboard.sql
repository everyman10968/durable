-- สรุปข้อมูลสำหรับหน้า Dashboard (ใช้สิทธิ์ของผู้เรียก ผ่าน RLS)
create or replace function public.art_dashboard_stats()
returns jsonb
language sql stable security invoker set search_path = public as $$
  select jsonb_build_object(
    'total', (select count(*) from art_assets),
    'in_use', (select count(*) from art_assets where status not in ('disposed', 'transferred_out')),
    'in_use_value', (select coalesce(sum(price), 0) from art_assets where status not in ('disposed', 'transferred_out')),
    'disposed', (select count(*) from art_assets where status in ('disposed', 'transferred_out')),
    'issues', (select count(*) from art_assets where cardinality(data_issues) > 0),
    'open_repairs', (select count(*) from art_maintenance_records where status not in ('done', 'cannot_repair')),
    'by_status', (select coalesce(jsonb_agg(x order by x.n desc), '[]') from (
        select status, count(*) as n, coalesce(sum(price), 0) as value from art_assets group by status) x),
    'by_category', (select coalesce(jsonb_agg(x order by x.value desc), '[]') from (
        select coalesce(c.name, 'ไม่ระบุ') as name, count(*) as n, coalesce(sum(a.price), 0) as value
        from art_assets a left join art_categories c on c.id = a.category_id
        where a.status not in ('disposed', 'transferred_out') group by 1) x),
    'by_department', (select coalesce(jsonb_agg(x order by x.n desc), '[]') from (
        select coalesce(d.name, 'ไม่ระบุ') as name, count(*) as n, coalesce(sum(a.price), 0) as value
        from art_assets a left join art_departments d on d.id = a.department_id
        where a.status not in ('disposed', 'transferred_out') group by 1 order by 2 desc limit 10) x),
    'by_fiscal_year', (select coalesce(jsonb_agg(x order by x.fy), '[]') from (
        select art_fiscal_year(acquired_on) as fy, count(*) as n, coalesce(sum(price), 0) as value
        from art_assets where acquired_on >= (current_date - interval '10 years') group by 1) x)
  )
$$;

grant execute on function public.art_dashboard_stats() to authenticated;
