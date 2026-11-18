-- CampusGo – "Forgot password"
--
-- Identity check (no real e-mail is sent): university e-mail + student/staff ID + phone.
--   students     -> the new password is set right away
--   store teams,
--   couriers     -> a request goes to the admin, who approves (password set) or rejects it
--   admins       -> not here: another admin resets it from the Staff tab
-- Every reset is logged in password_resets, which only admins can read.
-- As requested for the demo, the log also keeps the new password in plain text so the
-- admin can see it. Do not do this with real accounts.
--
-- Run once in the Supabase dashboard: SQL Editor → New query → paste this file → Run.

create table if not exists public.password_resets (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  email text not null,
  full_name text not null,
  account_type text not null,                 -- Student / Store team / Courier / Staff
  kind text not null check (kind in ('self', 'request')),
  status text not null check (status in ('done', 'pending', 'rejected')),
  new_password text not null,
  created_at timestamptz not null default now(),
  decided_at timestamptz
);
create index if not exists password_resets_created_idx on public.password_resets (created_at desc);

alter table public.password_resets enable row level security;
drop policy if exists "password resets: admins read" on public.password_resets;
create policy "password resets: admins read" on public.password_resets for select to authenticated using (public.is_admin());

-- Realtime: the admin sees new requests right away
do $$ begin
  alter publication supabase_realtime add table public.password_resets;
exception when duplicate_object then null; end $$;

create or replace function public.forgot_password(p_email text, p_student_id text, p_phone text, p_new_password text)
returns text   -- 'done' or 'pending'
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_profile public.profiles;
  v_duty text;
  v_type text;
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

  -- staff: one waiting request at a time (a new one replaces the old one)
  delete from public.password_resets where user_id = v_profile.id and status = 'pending';
  insert into public.password_resets (user_id, email, full_name, account_type, kind, status, new_password)
  values (v_profile.id, v_profile.email, v_profile.full_name, v_type, 'request', 'pending', p_new_password);
  return 'pending';
end;
$$;

create or replace function public.admin_decide_password_reset(p_id bigint, p_approve boolean)
returns public.password_resets
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.password_resets;
begin
  if not public.is_admin() then raise exception 'Only an admin can do this.'; end if;
  select * into v_row from public.password_resets where id = p_id for update;
  if not found or v_row.status <> 'pending' then raise exception 'This request was already handled.'; end if;

  if p_approve then
    update auth.users set encrypted_password = extensions.crypt(v_row.new_password, extensions.gen_salt('bf')), updated_at = now()
     where id = v_row.user_id;
  end if;
  update public.password_resets set status = case when p_approve then 'done' else 'rejected' end, decided_at = now()
   where id = p_id returning * into v_row;
  return v_row;
end;
$$;

revoke all on function public.forgot_password(text, text, text, text) from public;
revoke all on function public.admin_decide_password_reset(bigint, boolean) from public, anon;
grant execute on function public.forgot_password(text, text, text, text) to anon, authenticated;
grant execute on function public.admin_decide_password_reset(bigint, boolean) to authenticated;
