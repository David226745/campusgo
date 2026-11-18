-- CampusGo – Building K (the main building with the dome on the campus map)
-- It has the same rooms as the other buildings: K1.1 … K3.7.
--
-- Run once in the Supabase dashboard: SQL Editor → New query → paste this file → Run.
-- It can be run again safely.

insert into public.buildings (id, name, description, has_rooms)
values ('K', 'Building K', 'Main building', true)
on conflict (id) do update set name = excluded.name, description = excluded.description, has_rooms = true;

-- Keep seed_catalog() (supabase/seed.sql) in line
do $$
declare
  v_def text := pg_get_functiondef('public.seed_catalog()'::regprocedure);
begin
  if v_def not like '%(''K'', ''Building K''%' then
    execute replace(
      v_def,
      $q$('H', 'Building H', 'Sports Science building')$q$,
      $q$('H', 'Building H', 'Sports Science building'),
    ('K', 'Building K', 'Main building')$q$
    );
  end if;
end;
$$;
