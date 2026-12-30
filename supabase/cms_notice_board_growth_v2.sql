-- Growth tips / notice board v2: icons, detail popup, CTA links (e.g. WhatsApp group).
-- Safe to run: ADD COLUMN IF NOT EXISTS + replace read-only RPC only (no drops).
-- Run in Supabase SQL Editor after cms_female_home.sql

alter table public.female_notice_board_items
  add column if not exists icon_key text not null default 'bulb-outline';

alter table public.female_notice_board_items
  add column if not exists detail_body text;

alter table public.female_notice_board_items
  add column if not exists card_cta_label text not null default 'Learn more';

alter table public.female_notice_board_items
  add column if not exists detail_cta_label text;

alter table public.female_notice_board_items
  add column if not exists detail_cta_url text;

alter table public.female_notice_board_items
  add column if not exists display_style text not null default 'growth_card';

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'female_notice_board_display_style_check'
  ) then
    alter table public.female_notice_board_items
      add constraint female_notice_board_display_style_check
      check (display_style in ('growth_card', 'highlight_banner'));
  end if;
end
$$;

comment on column public.female_notice_board_items.icon_key is
  'Ionicons name for card icon when image_url is empty (e.g. logo-whatsapp, trending-up).';

comment on column public.female_notice_board_items.display_style is
  'highlight_banner = full-width strip above carousel (use for WhatsApp group join).';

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
        'iconKey', icon_key,
        'detailBody', detail_body,
        'cardCtaLabel', card_cta_label,
        'detailCtaLabel', detail_cta_label,
        'detailCtaUrl', detail_cta_url,
        'displayStyle', display_style,
        'sortOrder', sort_order
      )
      order by sort_order asc, created_at asc
    ),
    '[]'::json
  )
  from public.female_notice_board_items
  where is_active = true;
$$;