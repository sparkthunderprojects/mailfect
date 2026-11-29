-- Phase 3: visual email builder, brand kit, media library
alter table public.brands    add column if not exists brand_kit jsonb not null default '{}'::jsonb;
alter table public.campaigns add column if not exists design    jsonb;
alter table public.templates add column if not exists design    jsonb;

create table if not exists public.media_assets (
  id uuid primary key default gen_random_uuid(),
  brand_id uuid not null references public.brands(id) on delete cascade,
  name text not null,
  path text not null,
  url text not null,
  size_bytes integer,
  created_at timestamptz not null default now()
);
create index if not exists media_assets_brand on public.media_assets (brand_id, created_at desc);
alter table public.media_assets enable row level security;
drop policy if exists media_member_read on public.media_assets;
create policy media_member_read on public.media_assets for select to authenticated using (public.is_brand_member(brand_id));

-- Public bucket: email clients must be able to load images without signing in.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('mailfect-media', 'mailfect-media', true, 5242880, array['image/png','image/jpeg','image/gif','image/webp'])
on conflict (id) do update set public = true, file_size_limit = 5242880, allowed_mime_types = excluded.allowed_mime_types;
