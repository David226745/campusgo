-- CampusGo – "Other location": deliver somewhere that is not in the list
--
-- The student chooses "Other location", describes where they are (required) and can add a
-- photo of the place (camera or gallery). The photo goes to the private bucket
-- "location-photos" (folder = the student's account id). Store teams, couriers and admins
-- can open it; other students cannot.
--
-- Run once in the Supabase dashboard: SQL Editor → New query → paste this file → Run.

alter table public.orders add column if not exists location_note text;
alter table public.orders add column if not exists location_photo text;

-- places that need a description of where the student is
alter table public.buildings add column if not exists needs_description boolean not null default false;
insert into public.buildings (id, name, description, has_rooms, needs_description)
values ('X', 'Other location', 'Not in the list? Describe where you are and add a photo', false, true)
on conflict (id) do update set name = excluded.name, description = excluded.description, has_rooms = false, needs_description = true;

-- Photos of the place
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('location-photos', 'location-photos', false, 10485760,
        array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "location photos: students upload to their folder" on storage.objects;
create policy "location photos: students upload to their folder" on storage.objects for insert to authenticated
with check (bucket_id = 'location-photos' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "location photos: owner, staff and admin can open" on storage.objects;
create policy "location photos: owner, staff and admin can open" on storage.objects for select to authenticated
using (
  bucket_id = 'location-photos'
  and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin() or public.is_courier() or public.my_team() is not null)
);

drop policy if exists "location photos: owner and admin can delete" on storage.objects;
create policy "location photos: owner and admin can delete" on storage.objects for delete to authenticated
using (bucket_id = 'location-photos' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

-- Orders: a place that needs a description must have one; the photo must be the student's own
create or replace function public.orders_before_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_store public.stores;
  v_building public.buildings;
begin
  select * into v_store from public.stores where id = new.store_id;
  if found and not public.is_store_open(v_store) then
    raise exception '% is closed right now.', v_store.name;
  end if;

  select * into v_building from public.buildings b where b.name = new.building;
  if not public.is_valid_room(v_building.id, new.room) then
    raise exception 'Choose a room of % (for example %1.1).', coalesce(new.building, 'the building'), coalesce(v_building.id, 'D');
  end if;

  new.location_note := nullif(trim(coalesce(new.location_note, '')), '');
  if v_building.needs_description and length(coalesce(new.location_note, '')) < 5 then
    raise exception 'Describe where you are (at least 5 characters).';
  end if;
  if new.location_photo is not null and split_part(new.location_photo, '/', 1) <> new.user_id::text then
    raise exception 'Invalid photo.';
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

-- place_order: two optional values, the description of the place and the photo path
drop function if exists public.place_order(text, jsonb, text, text, text, text);
create or replace function public.place_order(
  p_store_id text, p_items jsonb, p_building text, p_room text, p_slot text, p_payment text,
  p_location_note text default null, p_location_photo text default null)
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

  for v_line in select * from jsonb_to_recordset(p_items) as x("productId" text, "unitPrice" numeric, qty int) loop
    if v_line.qty is null or v_line.qty <= 0 or v_line."unitPrice" is null or v_line."unitPrice" <= 0 then
      raise exception 'Invalid item in the cart.';
    end if;
    v_subtotal := v_subtotal + v_line."unitPrice" * v_line.qty;
  end loop;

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

  if p_payment = 'wallet' then
    select wallet_balance into v_balance from public.profiles where id = v_user for update;
    if v_balance < v_total then
      raise exception 'Insufficient wallet balance ($%). Top up your wallet or pay cash on delivery.', v_balance;
    end if;
    perform set_config('campusgo.trusted', 'on', true);
    update public.profiles set wallet_balance = wallet_balance - v_total where id = v_user;
  end if;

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
    building, room, slot, payment, status, status_times, courier, location_note, location_photo
  ) values (
    'CG' || lpad((floor(random() * 10000000))::int::text, 7, '0'),
    v_user, v_store.id, v_store.name, p_items, v_subtotal, v_fee, v_total,
    p_building, trim(p_room), p_slot, p_payment, 'Received',
    jsonb_build_object('Received', now()), coalesce(v_courier, 'Campus courier'),
    p_location_note, nullif(p_location_photo, '')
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
revoke all on function public.place_order(text, jsonb, text, text, text, text, text, text) from public, anon;
grant execute on function public.place_order(text, jsonb, text, text, text, text, text, text) to authenticated;
