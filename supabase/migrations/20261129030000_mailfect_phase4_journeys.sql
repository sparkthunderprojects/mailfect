-- Phase 4: multi-step journeys (automations with waits and branches)
create table if not exists public.journeys (
  id uuid primary key default gen_random_uuid(),
  brand_id uuid not null references public.brands(id) on delete cascade,
  name text not null,
  trigger_type text not null default 'event' check (trigger_type in ('event','signup','tag','manual')),
  trigger_value text,
  status text not null default 'draft' check (status in ('draft','active','paused')),
  allow_reentry boolean not null default false,
  first_step text,
  steps jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists journeys_brand on public.journeys (brand_id, status);

create table if not exists public.journey_enrollments (
  id uuid primary key default gen_random_uuid(),
  journey_id uuid not null references public.journeys(id) on delete cascade,
  brand_id uuid not null references public.brands(id) on delete cascade,
  contact_id uuid not null references public.contacts(id) on delete cascade,
  current_step text,
  status text not null default 'active' check (status in ('active','completed','exited')),
  next_run_at timestamptz not null default now(),
  last_message_id uuid,
  created_at timestamptz not null default now(),
  finished_at timestamptz
);
create unique index if not exists journey_enroll_one_active on public.journey_enrollments (journey_id, contact_id) where status = 'active';
create index if not exists journey_enroll_due on public.journey_enrollments (next_run_at) where status = 'active';

alter table public.messages add column if not exists journey_id uuid references public.journeys(id) on delete set null;

alter table public.journeys enable row level security;
alter table public.journey_enrollments enable row level security;
drop policy if exists journeys_member on public.journeys;
create policy journeys_member on public.journeys for all to authenticated using (public.is_brand_member(brand_id)) with check (public.is_brand_member(brand_id));
drop policy if exists journey_enroll_member_read on public.journey_enrollments;
create policy journey_enroll_member_read on public.journey_enrollments for select to authenticated using (public.is_brand_member(brand_id));
