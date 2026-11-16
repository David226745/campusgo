-- CampusGo – files to print (Supabase Storage)
--
-- When a student adds a printing job to the cart, the chosen file is uploaded to the
-- private bucket "print-files", in a folder named after the student's account id:
--     print-files/<user id>/<time>-<file name>
-- The cart line (and then the order) keeps the file's path, so the Printing Office
-- can open it from the order ticket.
--
-- Who can do what:
--   student          upload into their own folder; open and delete their own files
--   printing team    open every file (to print it)
--   admin            open and delete every file
--
-- Run once in the Supabase dashboard: SQL Editor → New query → paste this file → Run.
-- It can be run again safely.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'print-files', 'print-files', false, 26214400, -- 25 MB
  array[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'image/png', 'image/jpeg', 'image/gif', 'image/webp', 'image/heic'
  ]
)
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

-- The team that runs the Printing Office (its store team)
create or replace function public.is_printing_team()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(public.my_team() = (select coalesce(s.team, s.id) from public.stores s where s.id = 'printing'), false);
$$;
revoke all on function public.is_printing_team() from public, anon;
grant execute on function public.is_printing_team() to authenticated;

drop policy if exists "print files: students upload to their folder" on storage.objects;
create policy "print files: students upload to their folder"
on storage.objects for insert to authenticated
with check (bucket_id = 'print-files' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "print files: owner, printing team and admin can open" on storage.objects;
create policy "print files: owner, printing team and admin can open"
on storage.objects for select to authenticated
using (
  bucket_id = 'print-files'
  and ((storage.foldername(name))[1] = auth.uid()::text or public.is_printing_team() or public.is_admin())
);

drop policy if exists "print files: owner and admin can delete" on storage.objects;
create policy "print files: owner and admin can delete"
on storage.objects for delete to authenticated
using (
  bucket_id = 'print-files'
  and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin())
);
