-- CMS images (growth tips, tutorials). Safe to run: creates/updates bucket + read policy only.
-- Does NOT drop tables or delete stored files.
-- Run in Supabase SQL Editor after cms_female_home.sql.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'cms-media',
  'cms-media',
  true,
  10485760,
  array[
    'image/png',
    'image/jpeg',
    'image/jpg',
    'image/webp',
    'image/gif',
    'image/heic',
    'image/heif'
  ]::text[]
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname = 'cms_media_select_public'
  ) then
    create policy "cms_media_select_public"
      on storage.objects for select
      using (bucket_id = 'cms-media');
  end if;
end
$$;

-- Uploads use SUPABASE_SERVICE_ROLE_KEY in admin-backend (bypasses Storage RLS).
-- If you only use SUPABASE_ANON_KEY, add insert policies or set the service role key.