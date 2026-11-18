-- CampusGo – real campus buildings (matching the campus map in assets/campus-map.webp)
--
--   A  Admission building
--   B  Nursing building
--   C  Engineering building
--   D  Engineering building
--   G  Business building
--   H  Sports Science building
--   GF Green Field (outdoor, no rooms)   <- was id "G" before
-- Buildings E and F are removed. Old orders keep the building name they were placed
-- with, so their history does not change.
--
-- Run once in the Supabase dashboard: SQL Editor → New query → paste this file → Run.
-- It can be run again safely.

-- The Green Field moves from id "G" to "GF" (G is now the Business building)
update public.buildings set id = 'GF' where id = 'G' and not has_rooms;
update public.saved_locations set building_id = 'GF' where building_id = 'G' and room = 'Green Field';

insert into public.buildings (id, name, description, has_rooms) values
  ('A', 'Building A', 'Admission building', true),
  ('B', 'Building B', 'Nursing building', true),
  ('C', 'Building C', 'Engineering building', true),
  ('D', 'Building D', 'Engineering building', true),
  ('G', 'Building G', 'Business building', true),
  ('H', 'Building H', 'Sports Science building', true),
  ('GF', 'Green Field', 'Outdoor area – meet the courier on the field', false)
on conflict (id) do update set name = excluded.name, description = excluded.description, has_rooms = excluded.has_rooms;

delete from public.saved_locations where building_id in ('E', 'F');
delete from public.buildings where id in ('E', 'F');

-- Keep seed_catalog() (supabase/seed.sql) in line, so a re-seed does not bring E and F back
do $$
declare
  v_def text := pg_get_functiondef('public.seed_catalog()'::regprocedure);
  v_new text;
begin
  v_new := regexp_replace(
    v_def,
    'insert into public\.buildings \(id, name, description\) values.*?on conflict \(id\) do update set name = excluded\.name, description = excluded\.description;',
    $q$insert into public.buildings (id, name, description) values
    ('A', 'Building A', 'Admission building'),
    ('B', 'Building B', 'Nursing building'),
    ('C', 'Building C', 'Engineering building'),
    ('D', 'Building D', 'Engineering building'),
    ('G', 'Building G', 'Business building'),
    ('H', 'Building H', 'Sports Science building')
  on conflict (id) do update set name = excluded.name, description = excluded.description;$q$,
    's'
  );
  if v_new = v_def and v_def not like '%Sports Science building%' then
    raise exception 'seed_catalog(): buildings block not found';
  end if;
  execute v_new;
end;
$$;

-- A room is only valid in a building that exists (E and F are gone)
create or replace function public.is_valid_room(p_building_id text, p_room text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    case
      when not exists (select 1 from public.buildings b where b.id = p_building_id) then false
      when exists (select 1 from public.buildings b where b.id = p_building_id and not b.has_rooms)
        then p_room = (select b.name from public.buildings b where b.id = p_building_id)
      else
        left(p_room, length(p_building_id)) = p_building_id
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
