-- Female home CMS: tutorial videos + notice board (admin-backend + mobile public RPCs).
-- Before uploading images in admin CMS, run supabase/cms_media_storage.sql (creates `cms-media` bucket).

create table if not exists public.female_tutorial_videos (
  id text primary key,
  title text not null,
  thumbnail_url text not null,
  thumbnail_path text,
  video_url text,
  video_path text,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz
);

create table if not exists public.female_notice_board_items (
  id text primary key,
  title text not null,
  subtitle text,
  image_url text,
  image_path text,
  accent text not null default '#DB2777',
  action_key text,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz
);

create index if not exists female_tutorial_videos_active_sort_idx
  on public.female_tutorial_videos (is_active, sort_order);

create index if not exists female_notice_board_active_sort_idx
  on public.female_notice_board_items (is_active, sort_order);

alter table public.female_tutorial_videos enable row level security;
alter table public.female_notice_board_items enable row level security;

create policy "female_tutorial_videos_select_active"
  on public.female_tutorial_videos for select
  using (is_active = true);

create policy "female_notice_board_select_active"
  on public.female_notice_board_items for select
  using (is_active = true);

-- Public read for mobile app (anon + authenticated).
create or replace function public.get_female_tutorial_videos_public()
returns json
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    json_agg(
      json_build_object(
        'id', id,
        'title', title,
        'thumbnailUrl', thumbnail_url,
        'videoUrl', video_url,
        'sortOrder', sort_order
      )
      order by sort_order asc, created_at asc
    ),
    '[]'::json
  )
  from public.female_tutorial_videos
  where is_active = true;
$$;

create or replace function public.get_female_notice_board_public()
returns json
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    json_agg(
      json_build_object(
        'id', id,
        'title', title,
        'subtitle', subtitle,
        'imageUrl', image_url,
        'accent', accent,
        'actionKey', action_key,
        'sortOrder', sort_order
      )
      order by sort_order asc, created_at asc
    ),
    '[]'::json
  )
  from public.female_notice_board_items
  where is_active = true;
$$;

grant execute on function public.get_female_tutorial_videos_public() to anon, authenticated;
grant execute on function public.get_female_notice_board_public() to anon, authenticated;

-- If table already exists from an earlier run:
alter table public.female_tutorial_videos add column if not exists video_path text;
