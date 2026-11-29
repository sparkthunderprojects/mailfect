-- Phase 5: sign-up forms, landing pages / mini-site, surveys
create table if not exists public.forms (
  id uuid primary key default gen_random_uuid(),
  brand_id uuid not null references public.brands(id) on delete cascade,
  name text not null,
  slug text not null,
  title text not null default 'Join our list',
  description text not null default '',
  button_label text not null default 'Subscribe',
  success_message text not null default 'Thanks for subscribing!',
  redirect_url text,
  list_id uuid references public.lists(id) on delete set null,
  tag text,
  collect_name boolean not null default true,
  popup_delay_seconds integer not null default 5,
  status text not null default 'active' check (status in ('active','paused')),
  created_at timestamptz not null default now(),
  unique (brand_id, slug)
);
create table if not exists public.pages (
  id uuid primary key default gen_random_uuid(),
  brand_id uuid not null references public.brands(id) on delete cascade,
  title text not null,
  slug text not null,
  design jsonb not null default '{"blocks":[]}'::jsonb,
  html text,
  is_home boolean not null default false,
  status text not null default 'draft' check (status in ('draft','published')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (brand_id, slug)
);
create table if not exists public.surveys (
  id uuid primary key default gen_random_uuid(),
  brand_id uuid not null references public.brands(id) on delete cascade,
  name text not null,
  slug text not null,
  intro text not null default '',
  thank_you text not null default 'Thank you for your feedback!',
  questions jsonb not null default '[]'::jsonb,
  status text not null default 'draft' check (status in ('draft','open','closed')),
  created_at timestamptz not null default now(),
  unique (brand_id, slug)
);
create table if not exists public.survey_responses (
  id uuid primary key default gen_random_uuid(),
  survey_id uuid not null references public.surveys(id) on delete cascade,
  brand_id uuid not null references public.brands(id) on delete cascade,
  contact_id uuid references public.contacts(id) on delete set null,
  answers jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists survey_responses_survey on public.survey_responses (survey_id, created_at desc);

alter table public.forms enable row level security;
alter table public.pages enable row level security;
alter table public.surveys enable row level security;
alter table public.survey_responses enable row level security;
drop policy if exists forms_member on public.forms;
create policy forms_member on public.forms for all to authenticated using (public.is_brand_member(brand_id)) with check (public.is_brand_member(brand_id));
drop policy if exists pages_member on public.pages;
create policy pages_member on public.pages for all to authenticated using (public.is_brand_member(brand_id)) with check (public.is_brand_member(brand_id));
drop policy if exists surveys_member on public.surveys;
create policy surveys_member on public.surveys for all to authenticated using (public.is_brand_member(brand_id)) with check (public.is_brand_member(brand_id));
drop policy if exists survey_responses_member_read on public.survey_responses;
create policy survey_responses_member_read on public.survey_responses for select to authenticated using (public.is_brand_member(brand_id));
