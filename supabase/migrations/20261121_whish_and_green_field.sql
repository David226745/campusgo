-- CampusGo – dummy Whish Money accounts, and the Green Field delivery place
--
-- 1. Whish Money (simulated, no real payment):
--    - a student links a dummy Whish account (phone number + name); it starts with $100
--    - "Add demo money" adds $50 (up to $1,000)
--    - the student can pay an order with Whish, or move money from Whish to the
--      CampusGo wallet
--    - a cancelled or rejected order paid with Whish is refunded to Whish
--    The balance can only change through these server functions.
-- 2. Green Field: an outdoor delivery place with no rooms (room = "Green Field").
--
-- Run once in the Supabase dashboard: SQL Editor → New query → paste this file → Run.
-- It can be run again safely.

-- ---------------------------------------------------------------------------
-- 1. Whish accounts and their transactions
-- ---------------------------------------------------------------------------
create table if not exists public.whish_accounts (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  phone text not null,
  holder_name text not null,
  balance numeric(10, 2) not null default 100 check (balance >= 0),
  created_at timestamptz not null default now()
);

create table if not exists public.whish_transactions (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  type text not null check (type in ('credit', 'debit')),
  amount numeric(10, 2) not null check (amount > 0),
  label text not null,
  created_at timestamptz not null default now()
);
create index if not exists whish_transactions_user_idx on public.whish_transactions (user_id, created_at desc);

alter table public.whish_accounts enable row level security;
alter table public.whish_transactions enable row level security;

-- Students read their own Whish data (admins read all). Nobody writes directly:
-- every change goes through the functions below.
drop policy if exists "whish accounts: owner or admin can read" on public.whish_accounts;
create policy "whish accounts: owner or admin can read" on public.whish_accounts
for select to authenticated using (user_id = auth.uid() or public.is_admin());

drop policy if exists "whish transactions: owner or admin can read" on public.whish_transactions;
create policy "whish transactions: owner or admin can read" on public.whish_transactions
for select to authenticated using (user_id = auth.uid() or public.is_admin());

-- Link a dummy account. Lebanese number: 8 digits, optionally starting with +961.
create or replace function public.link_whish(p_phone text, p_holder text)
returns public.whish_accounts
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_phone text := regexp_replace(coalesce(p_phone, ''), '\s', '', 'g');
  v_account public.whish_accounts;
begin
  if auth.uid() is null then raise exception 'Please sign in first.'; end if;
  if v_phone !~ '^(\+961)?\d{8}$' then raise exception 'Enter a valid Lebanese phone number (8 digits).'; end if;
  if length(trim(coalesce(p_holder, ''))) < 2 then raise exception 'Enter the name on the Whish account.'; end if;
  if exists (select 1 from public.whish_accounts where user_id = auth.uid()) then
    raise exception 'A Whish account is already linked.';
  end if;

  insert into public.whish_accounts (user_id, phone, holder_name, balance)
  values (auth.uid(), v_phone, trim(p_holder), 100)
  returning * into v_account;
  insert into public.whish_transactions (user_id, type, amount, label)
  values (auth.uid(), 'credit', 100, 'Demo balance');
  return v_account;
end;
$$;

create or replace function public.unlink_whish()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.whish_transactions where user_id = auth.uid();
  delete from public.whish_accounts where user_id = auth.uid();
end;
$$;

-- Simulated money for demos: +$50, at most $1,000 in the account
create or replace function public.whish_add_demo_funds()
returns numeric
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_balance numeric(10, 2);
begin
  select balance into v_balance from public.whish_accounts where user_id = auth.uid() for update;
  if not found then raise exception 'Link a Whish account first.'; end if;
  if v_balance + 50 > 1000 then raise exception 'A demo Whish account can hold at most $1,000.'; end if;
  update public.whish_accounts set balance = balance + 50 where user_id = auth.uid() returning balance into v_balance;
  insert into public.whish_transactions (user_id, type, amount, label) values (auth.uid(), 'credit', 50, 'Demo money added');
  return v_balance;
end;
$$;

-- Move money from Whish to the CampusGo wallet
create or replace function public.whish_top_up_wallet(p_amount numeric)
returns numeric
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_whish numeric(10, 2);
  v_wallet numeric(10, 2);
begin
  if p_amount not in (5, 10, 20, 50) then raise exception 'Choose $5, $10, $20 or $50.'; end if;
  select balance into v_whish from public.whish_accounts where user_id = auth.uid() for update;
  if not found then raise exception 'Link a Whish account first.'; end if;
  if v_whish < p_amount then raise exception 'Not enough money on Whish ($%).', v_whish; end if;

  update public.whish_accounts set balance = balance - p_amount where user_id = auth.uid();
  insert into public.whish_transactions (user_id, type, amount, label) values (auth.uid(), 'debit', p_amount, 'To CampusGo wallet');

  perform set_config('campusgo.trusted', 'on', true);
  update public.profiles set wallet_balance = wallet_balance + p_amount where id = auth.uid() returning wallet_balance into v_wallet;
  insert into public.wallet_transactions (user_id, type, amount, label) values (auth.uid(), 'credit', p_amount, 'Top-up from Whish');
  return v_wallet;
end;
$$;

-- Refund of an order paid with Whish (back to Whish, or to the wallet if Whish was unlinked)
create or replace function public.refund_order_payment(p_order public.orders)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_order.payment = 'wallet'
     or (p_order.payment = 'whish' and not exists (select 1 from public.whish_accounts where user_id = p_order.user_id)) then
    perform set_config('campusgo.trusted', 'on', true);
    update public.profiles set wallet_balance = wallet_balance + p_order.total where id = p_order.user_id;
    insert into public.wallet_transactions (user_id, type, amount, label)
    values (p_order.user_id, 'credit', p_order.total, 'Refund – order ' || p_order.id);
  elsif p_order.payment = 'whish' then
    update public.whish_accounts set balance = balance + p_order.total where user_id = p_order.user_id;
    insert into public.whish_transactions (user_id, type, amount, label)
    values (p_order.user_id, 'credit', p_order.total, 'Refund – order ' || p_order.id);
  end if;
end;
$$;

revoke all on function public.link_whish(text, text) from public, anon;
revoke all on function public.unlink_whish() from public, anon;
revoke all on function public.whish_add_demo_funds() from public, anon;
revoke all on function public.whish_top_up_wallet(numeric) from public, anon;
revoke all on function public.refund_order_payment(public.orders) from public, anon, authenticated;
grant execute on function public.link_whish(text, text) to authenticated;
grant execute on function public.unlink_whish() to authenticated;
grant execute on function public.whish_add_demo_funds() to authenticated;
grant execute on function public.whish_top_up_wallet(numeric) to authenticated;

-- ---------------------------------------------------------------------------
-- 2. Orders: "whish" is a payment method
-- ---------------------------------------------------------------------------
alter table public.orders drop constraint if exists orders_payment_check;
alter table public.orders add constraint orders_payment_check check (payment in ('wallet', 'cash', 'whish'));

create or replace function public.place_order(p_store_id text, p_items jsonb, p_building text, p_room text, p_slot text, p_payment text)
returns public.orders
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_store public.stores;
  v_line record;
  v_product public.products;
  v_subtotal numeric(10, 2) := 0;
  v_fee numeric(10, 2);
  v_total numeric(10, 2);
  v_balance numeric(10, 2);
  v_courier text;
  v_order public.orders;
begin
  if v_user is null then raise exception 'Please sign in first.'; end if;
  if p_payment not in ('wallet', 'cash', 'whish') then raise exception 'Unknown payment method.'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then raise exception 'Your cart is empty.'; end if;
  if coalesce(trim(p_room), '') = '' then raise exception 'Room number is required.'; end if;

  select * into v_store from public.stores where id = p_store_id;
  if not found then raise exception 'This store no longer exists.'; end if;

  -- Subtotal from the cart lines
  for v_line in select * from jsonb_to_recordset(p_items) as x("productId" text, "unitPrice" numeric, qty int) loop
    if v_line.qty is null or v_line.qty <= 0 or v_line."unitPrice" is null or v_line."unitPrice" <= 0 then
      raise exception 'Invalid item in the cart.';
    end if;
    v_subtotal := v_subtotal + v_line."unitPrice" * v_line.qty;
  end loop;

  -- Stock check, product by product (locked so two orders cannot take the same last item)
  for v_line in
    select "productId" as product_id, sum(qty)::int as qty
      from jsonb_to_recordset(p_items) as x("productId" text, qty int)
     where "productId" <> 'print-job'
     group by "productId"
  loop
    select * into v_product from public.products where id = v_line.product_id for update;
    if not found or v_product.store_id <> p_store_id then
      raise exception 'A product in your cart is no longer available.';
    end if;
    if v_product.stock < v_line.qty then
      raise exception 'Not enough in stock: % (% available).', v_product.name, v_product.stock;
    end if;
    update public.products set stock = stock - v_line.qty where id = v_product.id;
  end loop;

  if v_subtotal < 2 then raise exception 'Minimum order is $2.00.'; end if;
  v_fee := case when v_subtotal >= 10 then 0 else 0.5 end;
  v_total := v_subtotal + v_fee;

  -- Wallet payment
  if p_payment = 'wallet' then
    select wallet_balance into v_balance from public.profiles where id = v_user for update;
    if v_balance < v_total then
      raise exception 'Insufficient wallet balance ($%). Top up your wallet or pay cash on delivery.', v_balance;
    end if;
    perform set_config('campusgo.trusted', 'on', true);
    update public.profiles set wallet_balance = wallet_balance - v_total where id = v_user;
  end if;

  -- Whish payment (dummy account)
  if p_payment = 'whish' then
    select balance into v_balance from public.whish_accounts where user_id = v_user for update;
    if not found then raise exception 'Link your Whish account first (Profile → Whish Money).'; end if;
    if v_balance < v_total then
      raise exception 'Not enough money on Whish ($%). Add money to Whish or choose another payment method.', v_balance;
    end if;
    update public.whish_accounts set balance = balance - v_total where user_id = v_user;
  end if;

  select name into v_courier from public.couriers order by random() limit 1;

  insert into public.orders (
    id, user_id, store_id, store_name, items, subtotal, fee, total,
    building, room, slot, payment, status, status_times, courier
  ) values (
    'CG' || lpad((floor(random() * 10000000))::int::text, 7, '0'),
    v_user, v_store.id, v_store.name, p_items, v_subtotal, v_fee, v_total,
    p_building, trim(p_room), p_slot, p_payment, 'Received',
    jsonb_build_object('Received', now()), coalesce(v_courier, 'Campus courier')
  ) returning * into v_order;

  if p_payment = 'wallet' then
    insert into public.wallet_transactions (user_id, type, amount, label)
    values (v_user, 'debit', v_total, 'Order ' || v_order.id || ' – ' || v_store.name);
  elsif p_payment = 'whish' then
    insert into public.whish_transactions (user_id, type, amount, label)
    values (v_user, 'debit', v_total, 'CampusGo order ' || v_order.id || ' – ' || v_store.name);
  end if;

  return v_order;
end;
$$;

-- Cancel by the student: refunds wallet or Whish
create or replace function public.cancel_order(p_order_id text)
returns public.orders
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders;
  v_line record;
begin
  select * into v_order from public.orders where id = p_order_id and user_id = auth.uid() for update;
  if not found then raise exception 'Order not found.'; end if;
  if v_order.status <> 'Received' then raise exception 'This order can no longer be cancelled.'; end if;

  for v_line in
    select "productId" as product_id, sum(qty)::int as qty
      from jsonb_to_recordset(v_order.items) as x("productId" text, qty int)
     where "productId" <> 'print-job'
     group by "productId"
  loop
    update public.products set stock = stock + v_line.qty where id = v_line.product_id;
  end loop;

  perform public.refund_order_payment(v_order);

  update public.orders
     set status = 'Cancelled', status_times = status_times || jsonb_build_object('Cancelled', now())
   where id = p_order_id
  returning * into v_order;
  return v_order;
end;
$$;

-- Store team actions: the reject refund now also handles Whish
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
    -- stock back (printing jobs have no stock) and refund the payment
    update public.products p
    set stock = p.stock + x.qty
    from (
      select i ->> 'productId' as product_id, sum((i ->> 'qty')::int) as qty
      from jsonb_array_elements(o.items) i
      group by 1
    ) x
    where p.id = x.product_id;

    perform public.refund_order_payment(o);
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
-- 3. Green Field: delivery place without rooms
-- ---------------------------------------------------------------------------
alter table public.buildings add column if not exists has_rooms boolean not null default true;

insert into public.buildings (id, name, description, has_rooms)
values ('G', 'Green Field', 'Outdoor area – meet the courier on the field', false)
on conflict (id) do update set name = excluded.name, description = excluded.description, has_rooms = false;

-- A building without rooms takes its own name as the "room" (e.g. "Green Field")
create or replace function public.is_valid_room(p_building_id text, p_room text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    case
      when exists (select 1 from public.buildings b where b.id = p_building_id and not b.has_rooms)
        then p_room = (select b.name from public.buildings b where b.id = p_building_id)
      else
        p_building_id is not null
        and left(p_room, length(p_building_id)) = p_building_id
        and exists (
          select 1
          from public.settings s,
               jsonb_array_elements(s.value) floor,
               jsonb_array_elements_text(floor) num
          where s.key = 'rooms' and p_building_id || num = p_room
        )
    end,
    false);
$$;
