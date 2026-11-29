-- Phase 6: reports (revenue attribution, saved custom reports, UTM switch)
alter table public.campaigns add column if not exists utm_enabled boolean not null default true;

create table if not exists public.revenue_events (
  id uuid primary key default gen_random_uuid(),
  brand_id uuid not null references public.brands(id) on delete cascade,
  contact_id uuid references public.contacts(id) on delete set null,
  order_ref text,
  amount numeric(12,2) not null check (amount >= 0),
  currency text not null default 'GBP',
  campaign_id uuid references public.campaigns(id) on delete set null,
  occurred_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create unique index if not exists revenue_order_unique on public.revenue_events (brand_id, order_ref) where order_ref is not null;
create index if not exists revenue_brand_time on public.revenue_events (brand_id, occurred_at desc);
create index if not exists revenue_campaign on public.revenue_events (campaign_id);

create table if not exists public.saved_reports (
  id uuid primary key default gen_random_uuid(),
  brand_id uuid not null references public.brands(id) on delete cascade,
  name text not null,
  config jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.revenue_events enable row level security;
alter table public.saved_reports enable row level security;
drop policy if exists revenue_member_read on public.revenue_events;
create policy revenue_member_read on public.revenue_events for select to authenticated using (public.is_brand_member(brand_id));
drop policy if exists saved_reports_member on public.saved_reports;
create policy saved_reports_member on public.saved_reports for all to authenticated using (public.is_brand_member(brand_id)) with check (public.is_brand_member(brand_id));
