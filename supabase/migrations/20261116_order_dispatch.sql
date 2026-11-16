-- CampusGo – order dispatch
-- Store teams approve orders and mark them ready, couriers accept and deliver them.
--
--   Received ──(store: Approve)──> Confirmed ──(store: Mark ready)──> Ready
--   Ready ──(courier: Accept)──> Assigned ──(courier: Picked up)──> On the way ──(courier: Delivered)──> Delivered
--   Received ──(store: Reject, or the student cancels)──> Cancelled (stock back, wallet refunded)
--
-- Run once in the Supabase dashboard: SQL Editor → New query → paste this file → Run.
-- It can be run again safely.

-- ---------------------------------------------------------------------------
-- 1. Store teams: the Cafeteria and the Coffee Corner share the "cafeteria" team.
--    A store without a team is its own team (team = store id).
-- ---------------------------------------------------------------------------
alter table public.stores add column if not exists team text;
update public.stores set team = 'cafeteria' where id in ('cafeteria', 'coffee');

-- ---------------------------------------------------------------------------
-- 2. Staff assignments: which accounts work for a store team, and which are couriers.
--    These accounts keep the role 'staff' in profiles.
-- ---------------------------------------------------------------------------
create table if not exists public.staff_assignments (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('store', 'courier')),
  team text,
  created_at timestamptz not null default now(),
  constraint staff_assignments_team_check check ((kind = 'store') = (team is not null))
);
alter table public.staff_assignments enable row level security;

drop policy if exists "Own assignment, admins see all" on public.staff_assignments;
create policy "Own assignment, admins see all" on public.staff_assignments
  for select to authenticated using (user_id = (select auth.uid()) or public.is_admin());

drop policy if exists "Admins manage assignments" on public.staff_assignments;
create policy "Admins manage assignments" on public.staff_assignments
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create or replace function public.my_team()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select team from public.staff_assignments where user_id = auth.uid() and kind = 'store';
$$;

create or replace function public.is_courier()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.staff_assignments where user_id = auth.uid() and kind = 'courier');
$$;

revoke all on function public.my_team() from public, anon;
revoke all on function public.is_courier() from public, anon;
grant execute on function public.my_team() to authenticated;
grant execute on function public.is_courier() to authenticated;

-- ---------------------------------------------------------------------------
-- 3. Orders: team, customer contact (for the store and the courier), assigned courier
-- ---------------------------------------------------------------------------
alter table public.orders add column if not exists team text;
alter table public.orders add column if not exists customer_name text;
alter table public.orders add column if not exists customer_phone text;
alter table public.orders add column if not exists courier_id uuid references public.profiles (id) on delete set null;
alter table public.orders add column if not exists courier_phone text;
alter table public.orders alter column courier drop not null;

create index if not exists orders_team_status_idx on public.orders (team, status);
create index if not exists orders_courier_idx on public.orders (courier_id);

-- Old simulated statuses -> new ones
update public.orders set status = 'Confirmed' where status = 'Preparing';

do $$
declare
  c record;
begin
  for c in
    select conname from pg_constraint
    where conrelid = 'public.orders'::regclass and contype = 'c' and pg_get_constraintdef(oid) ilike '%status%'
  loop
    execute format('alter table public.orders drop constraint %I', c.conname);
  end loop;
end;
$$;
alter table public.orders add constraint orders_status_check
  check (status in ('Received', 'Confirmed', 'Ready', 'Assigned', 'On the way', 'Delivered', 'Cancelled'));

update public.orders o
set team = coalesce(s.team, s.id)
from public.stores s
where s.id = o.store_id and o.team is null;

update public.orders o
set customer_name = p.full_name, customer_phone = p.phone
from public.profiles p
where p.id = o.user_id and o.customer_name is null;

-- Every new order starts as "Received", without a courier: the courier is the one who accepts it.
create or replace function public.orders_before_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.status := 'Received';
  new.courier := null;
  new.courier_id := null;
  new.courier_phone := null;
  select coalesce(s.team, s.id) into new.team from public.stores s where s.id = new.store_id;
  select p.full_name, p.phone into new.customer_name, new.customer_phone from public.profiles p where p.id = new.user_id;
  return new;
end;
$$;

drop trigger if exists orders_before_insert on public.orders;
create trigger orders_before_insert before insert on public.orders
  for each row execute function public.orders_before_insert();

-- The simulated tracking is replaced by the real workflow (kept so older app versions don't fail)
drop function if exists public.advance_orders();
create function public.advance_orders()
returns integer
language sql
as $$
  select 0;
$$;
grant execute on function public.advance_orders() to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Who sees which orders (added to the existing rules: students see their own, admins see all)
-- ---------------------------------------------------------------------------
drop policy if exists "Store team sees its orders" on public.orders;
create policy "Store team sees its orders" on public.orders
  for select to authenticated using (team = (select public.my_team()));

drop policy if exists "Couriers see open and own deliveries" on public.orders;
create policy "Couriers see open and own deliveries" on public.orders
  for select to authenticated using (
    (select public.is_courier()) and ((status = 'Ready' and courier_id is null) or courier_id = (select auth.uid()))
  );

-- ---------------------------------------------------------------------------
-- 5. Store team actions: 'approve', 'ready', 'reject'  (admins can do them too)
-- ---------------------------------------------------------------------------
create or replace function public.store_update_order(p_order_id text, p_action text)
returns public.orders
language plpgsql
security definer
set search_path = ''
as $$
declare
  o public.orders;
  next_status text;
begin
  select * into o from public.orders where id = p_order_id for update;
  if not found or not (public.is_admin() or coalesce(o.team = public.my_team(), false)) then
    raise exception 'Order not found.';
  end if;

  if p_action = 'approve' and o.status = 'Received' then
    next_status := 'Confirmed';
  elsif p_action = 'ready' and o.status = 'Confirmed' then
    next_status := 'Ready';
  elsif p_action = 'reject' and o.status = 'Received' then
    next_status := 'Cancelled';
  else
    raise exception 'This order is already %.', lower(o.status);
  end if;

  if next_status = 'Cancelled' then
    -- stock back (printing jobs have no stock) and refund the wallet
    update public.products p
    set stock = p.stock + x.qty
    from (
      select i ->> 'productId' as product_id, sum((i ->> 'qty')::int) as qty
      from jsonb_array_elements(o.items) i
      group by 1
    ) x
    where p.id = x.product_id;

    if o.payment = 'wallet' then
      update public.profiles set wallet_balance = wallet_balance + o.total where id = o.user_id;
      insert into public.wallet_transactions (user_id, type, amount, label)
      values (o.user_id, 'credit', o.total, 'Refund – order ' || o.id);
    end if;
  end if;

  update public.orders
  set status = next_status,
      status_times = coalesce(status_times, '{}'::jsonb) || jsonb_build_object(next_status, now())
  where id = o.id
  returning * into o;
  return o;
end;
$$;

-- ---------------------------------------------------------------------------
-- 6. Courier actions: 'accept' (a ready order), 'pickup', 'deliver' (own orders only)
-- ---------------------------------------------------------------------------
create or replace function public.courier_update_order(p_order_id text, p_action text)
returns public.orders
language plpgsql
security definer
set search_path = ''
as $$
declare
  o public.orders;
  me public.profiles;
  next_status text;
begin
  if not public.is_courier() then raise exception 'Only a courier can do this.'; end if;
  select * into me from public.profiles where id = auth.uid();

  -- "for update": two couriers accepting the same order at once -> only the first one gets it
  select * into o from public.orders where id = p_order_id for update;
  if not found then raise exception 'Order not found.'; end if;

  if p_action = 'accept' then
    if o.courier_id is not null then
      raise exception 'Another courier already took this order.';
    elsif o.status <> 'Ready' then
      raise exception 'This order is not ready for pick-up.';
    end if;
    update public.orders
    set status = 'Assigned',
        courier_id = me.id,
        courier = me.full_name,
        courier_phone = me.phone,
        status_times = coalesce(status_times, '{}'::jsonb) || jsonb_build_object('Assigned', now())
    where id = o.id
    returning * into o;
    return o;
  end if;

  if o.courier_id is distinct from me.id then raise exception 'Order not found.'; end if;
  if p_action = 'pickup' and o.status = 'Assigned' then
    next_status := 'On the way';
  elsif p_action = 'deliver' and o.status = 'On the way' then
    next_status := 'Delivered';
  else
    raise exception 'This order is already %.', lower(o.status);
  end if;

  update public.orders
  set status = next_status,
      status_times = coalesce(status_times, '{}'::jsonb) || jsonb_build_object(next_status, now())
  where id = o.id
  returning * into o;
  return o;
end;
$$;

revoke all on function public.store_update_order(text, text) from public, anon;
revoke all on function public.courier_update_order(text, text) from public, anon;
grant execute on function public.store_update_order(text, text) to authenticated;
grant execute on function public.courier_update_order(text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 7. Demo team accounts (password rule: 8+ characters with a number)
-- ---------------------------------------------------------------------------
do $$
declare
  a record;
  uid uuid;
begin
  for a in
    select * from (values
      ('cafeteria@ua.edu.lb', 'cafe1234',    'Cafeteria Team',   '10000002', '71000002', 'store',   'cafeteria'),
      ('bookstore@ua.edu.lb', 'books1234',   'Bookstore Team',   '10000003', '71000003', 'store',   'bookstore'),
      ('printing@ua.edu.lb',  'print1234',   'Printing Office',  '10000004', '71000004', 'store',   'printing'),
      ('courier@ua.edu.lb',   'courier1234', 'Karim Haddad',     '10000005', '71000005', 'courier', null)
    ) as t (email, password, full_name, staff_id, phone, kind, team)
  loop
    select id into uid from public.profiles where email = a.email;
    if uid is null then
      perform public._create_account(a.email, a.password, a.full_name, a.staff_id, 'Staff', a.phone, 'staff');
      select id into uid from public.profiles where email = a.email;
    end if;
    insert into public.staff_assignments (user_id, kind, team) values (uid, a.kind, a.team)
    on conflict (user_id) do update set kind = excluded.kind, team = excluded.team;
  end loop;
end;
$$;
