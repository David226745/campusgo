-- CampusGo – courier delivery area, and the result of a password request
--
-- 1. staff_assignments.delivery_zones: the buildings a courier delivers to (ids, e.g. {A,D}).
--    Empty = every building. The courier only gets a notification for ready orders going
--    to those buildings. The courier sets it with set_my_delivery_zones().
-- 2. forgot_password() now returns 'pending:<request id>' for a request, and
--    password_request_result(id, email) tells the login page if the admin approved or
--    rejected it (both the id and the e-mail are needed).
--
-- Run once in the Supabase dashboard: SQL Editor → New query → paste this file → Run.

alter table public.staff_assignments add column if not exists delivery_zones text[] not null default '{}';

create or replace function public.set_my_delivery_zones(p_zones text[])
returns text[]
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_zones text[] := coalesce(p_zones, '{}');
begin
  if not exists (select 1 from public.staff_assignments where user_id = auth.uid() and kind = 'courier') then
    raise exception 'Only a courier can choose a delivery area.';
  end if;
  if exists (select 1 from unnest(v_zones) z where not exists (select 1 from public.buildings b where b.id = z)) then
    raise exception 'Unknown building in the delivery area.';
  end if;
  update public.staff_assignments set delivery_zones = v_zones where user_id = auth.uid();
  return v_zones;
end;
$$;
revoke all on function public.set_my_delivery_zones(text[]) from public, anon;
grant execute on function public.set_my_delivery_zones(text[]) to authenticated;

create or replace function public.forgot_password(p_email text, p_student_id text, p_phone text, p_new_password text)
returns text   -- 'done', or 'pending:<request id>'
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_profile public.profiles;
  v_duty text;
  v_type text;
  v_id bigint;
  v_phone text := regexp_replace(coalesce(p_phone, ''), '(\s|^\+961)', '', 'g');
begin
  select * into v_profile from public.profiles
   where lower(email) = lower(trim(coalesce(p_email, '')))
     and student_id = trim(coalesce(p_student_id, ''))
     and regexp_replace(phone, '(\s|^\+961)', '', 'g') = v_phone;
  if not found then raise exception 'The email, ID and phone number do not match an account.'; end if;

  if length(coalesce(p_new_password, '')) < 8 then raise exception 'Password must be at least 8 characters.'; end if;
  if p_new_password !~ '\d' then raise exception 'Password must contain at least one number.'; end if;

  if v_profile.role = 'admin' then
    raise exception 'Admin passwords are reset by another admin (Staff tab).';
  end if;

  select kind into v_duty from public.staff_assignments where user_id = v_profile.id;
  v_type := case when v_duty = 'store' then 'Store team' when v_duty = 'courier' then 'Courier'
                 when v_profile.role = 'student' then 'Student' else 'Staff' end;

  if v_type = 'Student' then
    update auth.users set encrypted_password = extensions.crypt(p_new_password, extensions.gen_salt('bf')), updated_at = now()
     where id = v_profile.id;
    insert into public.password_resets (user_id, email, full_name, account_type, kind, status, new_password, decided_at)
    values (v_profile.id, v_profile.email, v_profile.full_name, v_type, 'self', 'done', p_new_password, now());
    return 'done';
  end if;

  delete from public.password_resets where user_id = v_profile.id and status = 'pending';
  insert into public.password_resets (user_id, email, full_name, account_type, kind, status, new_password)
  values (v_profile.id, v_profile.email, v_profile.full_name, v_type, 'request', 'pending', p_new_password)
  returning id into v_id;
  return 'pending:' || v_id;
end;
$$;

-- 'pending', 'approved', 'rejected', or null when unknown
create or replace function public.password_request_result(p_id bigint, p_email text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case status when 'done' then 'approved' else status end
  from public.password_resets
  where id = p_id and kind = 'request' and lower(email) = lower(trim(coalesce(p_email, '')));
$$;
revoke all on function public.password_request_result(bigint, text) from public;
grant execute on function public.password_request_result(bigint, text) to anon, authenticated;
