-- CampusGo – import the dummy catalog from src/data/campus.json (npm run data:upload)
--
-- The JSON file holds the demo data: stores, products, buildings, delivery slots and
-- settings (rooms, faculties, printing prices, home photo). New data (accounts, orders,
-- carts, wallets, stores and products created by the admin…) is saved in Supabase.
--
-- admin_import_catalog(data):
--   stores, products          added when missing; existing rows are NOT changed
--                             (live stock and the admin's edits are kept)
--   buildings, delivery slots,
--   settings                  added or updated from the file
-- Admins only.
--
-- Run once in the Supabase dashboard: SQL Editor → New query → paste this file → Run.

create or replace function public.admin_import_catalog(p_data jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_stores int; v_products int; v_buildings int; v_slots int; v_settings int;
begin
  if not public.is_admin() then raise exception 'Only an admin can do this.'; end if;

  with ins as (
    insert into public.stores
    select * from jsonb_populate_recordset(null::public.stores, coalesce(p_data -> 'stores', '[]'))
    on conflict (id) do nothing returning 1
  ) select count(*) into v_stores from ins;

  with ins as (
    insert into public.products
    select * from jsonb_populate_recordset(null::public.products, coalesce(p_data -> 'products', '[]'))
    on conflict (id) do nothing returning 1
  ) select count(*) into v_products from ins;

  with up as (
    insert into public.buildings (id, name, description, has_rooms)
    select id, name, description, coalesce(has_rooms, true)
    from jsonb_populate_recordset(null::public.buildings, coalesce(p_data -> 'buildings', '[]'))
    on conflict (id) do update set name = excluded.name, description = excluded.description, has_rooms = excluded.has_rooms
    returning 1
  ) select count(*) into v_buildings from up;

  with up as (
    insert into public.delivery_slots
    select * from jsonb_populate_recordset(null::public.delivery_slots, coalesce(p_data -> 'delivery_slots', '[]'))
    on conflict (id) do update set start_time = excluded.start_time, end_time = excluded.end_time
    returning 1
  ) select count(*) into v_slots from up;

  with up as (
    insert into public.settings (key, value)
    select s.key, s.value from jsonb_each(coalesce(p_data -> 'settings', '{}')) as s (key, value)
    on conflict (key) do update set value = excluded.value
    returning 1
  ) select count(*) into v_settings from up;

  return jsonb_build_object('stores_added', v_stores, 'products_added', v_products,
                            'buildings', v_buildings, 'delivery_slots', v_slots, 'settings', v_settings);
end;
$$;

revoke all on function public.admin_import_catalog(jsonb) from public, anon;
grant execute on function public.admin_import_catalog(jsonb) to authenticated;
