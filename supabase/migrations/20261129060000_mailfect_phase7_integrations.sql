-- Phase 7: outgoing webhooks and shop integrations (Shopify, WooCommerce).
create table if not exists public.webhook_endpoints (
  id uuid primary key default gen_random_uuid(),
  brand_id uuid not null references public.brands(id) on delete cascade,
  url text not null,
  events text[] not null default '{}',   -- empty = all events
  secret text not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create table if not exists public.webhook_deliveries (
  id uuid primary key default gen_random_uuid(),
  endpoint_id uuid not null references public.webhook_endpoints(id) on delete cascade,
  brand_id uuid not null references public.brands(id) on delete cascade,
  event text not null,
  payload jsonb not null default '{}'::jsonb,
  status int,
  error text,
  created_at timestamptz not null default now()
);
create index if not exists webhook_deliveries_ep on public.webhook_deliveries (endpoint_id, created_at desc);
create table if not exists public.shop_integrations (
  id uuid primary key default gen_random_uuid(),
  brand_id uuid not null references public.brands(id) on delete cascade,
  kind text not null check (kind in ('shopify','woocommerce')),
  token text not null unique,
  secret text not null,
  tag text,
  list_id uuid references public.lists(id) on delete set null,
  add_customers boolean not null default true,
  last_event_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.webhook_endpoints enable row level security;
alter table public.webhook_deliveries enable row level security;
alter table public.shop_integrations enable row level security;
create policy webhook_endpoints_member on public.webhook_endpoints for select to authenticated using (public.is_brand_member(brand_id));
create policy webhook_deliveries_member on public.webhook_deliveries for select to authenticated using (public.is_brand_member(brand_id));
create policy shop_integrations_member on public.shop_integrations for select to authenticated using (public.is_brand_member(brand_id));
