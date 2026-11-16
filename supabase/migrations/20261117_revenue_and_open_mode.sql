-- CampusGo – revenue dashboard and store open mode
--
--   1. stores.service_type   cafeteria / printing / other   (used to split revenue)
--   2. stores.open_mode      auto / always_open / always_closed
--   3. is_store_open()       the one rule that decides if a store is open (Asia/Beirut time)
--      -> new orders for a closed store are now refused by the server
--   4. orders.service_type   saved when the order is placed, so past revenue never changes
--   5. admin_revenue_day() / admin_revenue_month()   admin-only, grouped in SQL
--   6. "Always Open Test Shop" for testing orders at any hour
--
-- Run once in the Supabase dashboard: SQL Editor → New query → paste this file → Run.
-- It can be run again safely.

-- ---------------------------------------------------------------------------
-- 1. Service type of each store
-- ---------------------------------------------------------------------------
alter table public.stores add column if not exists service_type text not null default 'other';
alter table public.stores drop constraint if exists stores_service_type_check;
alter table public.stores add constraint stores_service_type_check check (service_type in ('cafeteria', 'printing', 'other'));
update public.stores set service_type = 'cafeteria' where id in ('cafeteria', 'coffee');
update public.stores set service_type = 'printing' where id = 'printing';

-- ---------------------------------------------------------------------------
-- 2. Open mode: 'auto' follows the opening days and hours (every existing store)
-- ---------------------------------------------------------------------------
alter table public.stores add column if not exists open_mode text not null default 'auto';
alter table public.stores drop constraint if exists stores_open_mode_check;
alter table public.stores add constraint stores_open_mode_check check (open_mode in ('auto', 'always_open', 'always_closed'));

-- ---------------------------------------------------------------------------
-- 3. Campus time and opening rule.
--    The database runs in UTC; the campus is in Asia/Beirut.
--    Same rule as isStoreOpen() in src/utils/time.js.
-- ---------------------------------------------------------------------------
create or replace function public.campus_day(p_at timestamptz)
returns date
language sql
immutable
set search_path = ''
as $$
  select (p_at at time zone 'Asia/Beirut')::date;
$$;

create or replace function public.is_store_open(p_store public.stores, p_at timestamptz default now())
returns boolean
language sql
stable
set search_path = ''
as $$
  select case p_store.open_mode
    when 'always_open' then true
    when 'always_closed' then false
    else extract(dow from p_at at time zone 'Asia/Beirut')::int = any (p_store.open_days)
         and (p_at at time zone 'Asia/Beirut')::time >= p_store.open::time
         and (p_at at time zone 'Asia/Beirut')::time < p_store.close::time
  end;
$$;

revoke all on function public.campus_day(timestamptz) from public, anon;
revoke all on function public.is_store_open(public.stores, timestamptz) from public, anon;
grant execute on function public.campus_day(timestamptz) to authenticated;
grant execute on function public.is_store_open(public.stores, timestamptz) to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Orders keep the service type of their store.
--    The insert trigger also refuses orders for a closed store: it runs inside
--    place_order's transaction, so the stock and wallet changes are rolled back.
-- ---------------------------------------------------------------------------
alter table public.orders add column if not exists service_type text not null default 'other';
alter table public.orders drop constraint if exists orders_service_type_check;
alter table public.orders add constraint orders_service_type_check check (service_type in ('cafeteria', 'printing', 'other'));

update public.orders o set service_type = s.service_type
from public.stores s where s.id = o.store_id and o.service_type is distinct from s.service_type;

create or replace function public.orders_before_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_store public.stores;
begin
  select * into v_store from public.stores where id = new.store_id;
  if found and not public.is_store_open(v_store) then
    raise exception '% is closed right now.', v_store.name;
  end if;

  new.status := 'Received';
  new.courier := null;
  new.courier_id := null;
  new.courier_phone := null;
  new.team := coalesce(v_store.team, v_store.id);
  new.service_type := coalesce(v_store.service_type, 'other');
  select p.full_name, p.phone into new.customer_name, new.customer_phone from public.profiles p where p.id = new.user_id;
  return new;
end;
$$;

create index if not exists orders_revenue_idx on public.orders (status, created_at);

-- ---------------------------------------------------------------------------
-- 5. Revenue (admins only). Only delivered orders count; cancelled and
--    in-progress orders are left out. Revenue = what the customer paid
--    (items + delivery fee). Days are campus days (Asia/Beirut).
-- ---------------------------------------------------------------------------
create or replace function public.admin_revenue_day(p_day date)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_result jsonb;
begin
  if not public.is_admin() then raise exception 'Only an admin can do this.'; end if;

  with delivered as (
    select service_type, total, fee
    from public.orders
    where status = 'Delivered' and public.campus_day(created_at) = p_day
  ),
  services as (
    select s.service_type,
           count(d.total) as orders,
           coalesce(sum(d.total), 0) as revenue
    from (values ('cafeteria'), ('printing'), ('other')) as s (service_type)
    left join delivered d on d.service_type = s.service_type
    group by s.service_type
  )
  select jsonb_build_object(
    'day', p_day,
    'orders', (select count(*) from delivered),
    'revenue', (select coalesce(sum(total), 0) from delivered),
    'fees', (select coalesce(sum(fee), 0) from delivered),
    'services', (select jsonb_agg(jsonb_build_object('service', service_type, 'orders', orders, 'revenue', revenue)
                                  order by array_position(array['cafeteria', 'printing', 'other'], service_type))
                 from services)
  ) into v_result;
  return v_result;
end;
$$;

-- p_month: any date in the month (e.g. 2026-11-01)
create or replace function public.admin_revenue_month(p_month date)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_first date := date_trunc('month', p_month)::date;
  v_last date := (date_trunc('month', p_month) + interval '1 month - 1 day')::date;
  v_result jsonb;
begin
  if not public.is_admin() then raise exception 'Only an admin can do this.'; end if;

  with delivered as (
    select public.campus_day(created_at) as day, service_type, total, fee
    from public.orders
    where status = 'Delivered'
      -- a slightly wider window in UTC, then the exact campus days
      and created_at >= v_first - interval '1 day' and created_at < v_last + interval '2 days'
  ),
  in_month as (
    select * from delivered where day between v_first and v_last
  ),
  services as (
    select s.service_type, count(m.total) as orders, coalesce(sum(m.total), 0) as revenue
    from (values ('cafeteria'), ('printing'), ('other')) as s (service_type)
    left join in_month m on m.service_type = s.service_type
    group by s.service_type
  ),
  days as (
    select d::date as day,
           count(m.total) as orders,
           coalesce(sum(m.total), 0) as revenue,
           coalesce(sum(m.total) filter (where m.service_type = 'cafeteria'), 0) as cafeteria,
           coalesce(sum(m.total) filter (where m.service_type = 'printing'), 0) as printing,
           coalesce(sum(m.total) filter (where m.service_type = 'other'), 0) as other
    from generate_series(v_first, v_last, interval '1 day') as d
    left join in_month m on m.day = d::date
    group by d
  )
  select jsonb_build_object(
    'month', v_first,
    'orders', (select count(*) from in_month),
    'revenue', (select coalesce(sum(total), 0) from in_month),
    'fees', (select coalesce(sum(fee), 0) from in_month),
    'services', (select jsonb_agg(jsonb_build_object('service', service_type, 'orders', orders, 'revenue', revenue)
                                  order by array_position(array['cafeteria', 'printing', 'other'], service_type))
                 from services),
    'days', (select jsonb_agg(jsonb_build_object('day', day, 'orders', orders, 'revenue', revenue,
                                                 'cafeteria', cafeteria, 'printing', printing, 'other', other)
                              order by day)
             from days)
  ) into v_result;
  return v_result;
end;
$$;

revoke all on function public.admin_revenue_day(date) from public, anon;
revoke all on function public.admin_revenue_month(date) from public, anon;
grant execute on function public.admin_revenue_day(date) to authenticated;
grant execute on function public.admin_revenue_month(date) to authenticated;

-- ---------------------------------------------------------------------------
-- 6. A store that is always open, for testing orders at any hour
-- ---------------------------------------------------------------------------
insert into public.stores (id, name, category, description, icon, color, cover, prep_time, open_days, open, close, sort_order, service_type, open_mode)
values ('test-shop', 'Always Open Test Shop', 'Test', 'For testing orders at any hour. Always open.', 'flask', '#7C3AED', '', 5,
        '{0,1,2,3,4,5,6}', '00:00', '23:59', 99, 'other', 'always_open')
on conflict (id) do update set open_mode = 'always_open', service_type = 'other';

insert into public.products (id, store_id, category, name, emoji, image, price, stock, description, options) values
  ('test-snack', 'test-shop', 'Test items', 'Test Snack', '🍫', '', 2.5, 50, 'A test item.', '[]'::jsonb),
  ('test-drink', 'test-shop', 'Test items', 'Test Drink', '🧃', '', 1.5, 50, 'A test item with a size option.',
   '[{"name":"Size","multiple":false,"choices":[{"label":"Small","price":0},{"label":"Large","price":0.5}]}]'::jsonb),
  ('test-pen', 'test-shop', 'Test items', 'Test Pen', '🖊️', '', 1, 50, 'A test item.', '[]'::jsonb)
on conflict (id) do nothing;
