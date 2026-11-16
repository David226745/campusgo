-- CampusGo – classroom picker
--
-- Every building has the same rooms, floor by floor. A room is the building letter
-- followed by the room number: building D, room 1.1 -> "D1.1".
-- The list is stored in the settings table (key "rooms"), so the app reads it from
-- Supabase like the rest of the catalog, and the server refuses orders and saved
-- locations whose room does not exist in the chosen building.
--
-- Run once in the Supabase dashboard: SQL Editor → New query → paste this file → Run.
-- It can be run again safely.

insert into public.settings (key, value)
values ('rooms', '[["1.1","1.4","1.5","1.6","1.7"],["2.1","2.4","2.5","2.6","2.7"],["3.1","3.4","3.5","3.6","3.7"]]'::jsonb)
on conflict (key) do update set value = excluded.value;

-- true when p_room (e.g. "D1.1") is a room of the building p_building_id (e.g. "D")
create or replace function public.is_valid_room(p_building_id text, p_room text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    p_building_id is not null
    and left(p_room, length(p_building_id)) = p_building_id
    and exists (
      select 1
      from public.settings s,
           jsonb_array_elements(s.value) floor,
           jsonb_array_elements_text(floor) num
      where s.key = 'rooms' and p_building_id || num = p_room
    ),
    false);
$$;
revoke all on function public.is_valid_room(text, text) from public, anon;
grant execute on function public.is_valid_room(text, text) to authenticated;

-- Orders: the building is saved by name ("Building D"), the room as "D1.1".
-- Same trigger as in 20261117_revenue_and_open_mode.sql, plus the room check.
create or replace function public.orders_before_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_store public.stores;
  v_building_id text;
begin
  select * into v_store from public.stores where id = new.store_id;
  if found and not public.is_store_open(v_store) then
    raise exception '% is closed right now.', v_store.name;
  end if;

  select b.id into v_building_id from public.buildings b where b.name = new.building;
  if not public.is_valid_room(v_building_id, new.room) then
    raise exception 'Choose a room of % (for example %1.1).', coalesce(new.building, 'the building'), coalesce(v_building_id, 'D');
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

-- Saved locations: same rule
create or replace function public.saved_locations_check_room()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not public.is_valid_room(new.building_id, new.room) then
    raise exception 'Choose a room of building % (for example %1.1).', new.building_id, new.building_id;
  end if;
  return new;
end;
$$;

drop trigger if exists saved_locations_check_room on public.saved_locations;
create trigger saved_locations_check_room
before insert or update on public.saved_locations
for each row execute function public.saved_locations_check_room();
