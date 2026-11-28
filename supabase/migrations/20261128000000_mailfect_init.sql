/*
# Mailfect initial schema

Multi-brand email platform. One install serves every business you run.

- brands: one per business (Knightverge, Miss Petty, ...). Own sending domain/from address.
- brand_members: which signed-in users can manage which brand.
- brand_api_keys: hashed keys other apps use to call the send/events API.
- contacts: per-brand, unique email, with subscription status (consent + unsubscribe).
- lists / list_contacts: static audiences.
- templates: reusable HTML + subject with {{merge}} tags.
- campaigns: one-off broadcasts to a list.
- automations: "when event X happens, send template Y" (e.g. user.signed_up -> welcome).
- messages: every email sent (transactional, campaign, automation) with delivery status.
- message_events: delivered/opened/clicked/bounced/complained from Resend webhooks.

All tables are RLS-protected. The app's server uses the service role; signed-in
users only ever see brands they are a member of.
*/

create extension if not exists pgcrypto;

create table if not exists brands (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  from_name text not null,
  from_email text not null,
  reply_to text,
  sending_domain text,
  resend_domain_id text,
  physical_address text,
  created_at timestamptz not null default now()
);

create table if not exists brand_members (
  brand_id uuid not null references brands(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'admin' check (role in ('admin','editor')),
  primary key (brand_id, user_id)
);

create or replace function is_brand_member(b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from brand_members m where m.brand_id = b and m.user_id = auth.uid());
$$;

create table if not exists brand_api_keys (
  id uuid primary key default gen_random_uuid(),
  brand_id uuid not null references brands(id) on delete cascade,
  label text not null,
  key_hash text not null unique,
  key_prefix text not null,
  created_at timestamptz not null default now(),
  revoked_at timestamptz
);

create table if not exists contacts (
  id uuid primary key default gen_random_uuid(),
  brand_id uuid not null references brands(id) on delete cascade,
  email text not null,
  first_name text,
  last_name text,
  status text not null default 'subscribed' check (status in ('subscribed','unsubscribed','bounced','complained')),
  source text not null default 'manual',
  attributes jsonb not null default '{}'::jsonb,
  consented_at timestamptz not null default now(),
  unsubscribed_at timestamptz,
  created_at timestamptz not null default now(),
  constraint contacts_email_lower check (email = lower(email)),
  unique (brand_id, email)
);

create table if not exists lists (
  id uuid primary key default gen_random_uuid(),
  brand_id uuid not null references brands(id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now(),
  unique (brand_id, name)
);

create table if not exists list_contacts (
  list_id uuid not null references lists(id) on delete cascade,
  contact_id uuid not null references contacts(id) on delete cascade,
  added_at timestamptz not null default now(),
  primary key (list_id, contact_id)
);

create table if not exists templates (
  id uuid primary key default gen_random_uuid(),
  brand_id uuid not null references brands(id) on delete cascade,
  name text not null,
  subject text not null,
  html text not null,
  kind text not null default 'marketing' check (kind in ('marketing','transactional')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (brand_id, name)
);

create table if not exists campaigns (
  id uuid primary key default gen_random_uuid(),
  brand_id uuid not null references brands(id) on delete cascade,
  list_id uuid references lists(id) on delete set null,
  template_id uuid references templates(id) on delete set null,
  name text not null,
  subject text not null,
  html text not null,
  status text not null default 'draft' check (status in ('draft','sending','sent','failed')),
  sent_at timestamptz,
  recipient_count int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists automations (
  id uuid primary key default gen_random_uuid(),
  brand_id uuid not null references brands(id) on delete cascade,
  name text not null,
  trigger_event text not null,
  template_id uuid not null references templates(id) on delete restrict,
  add_to_list_id uuid references lists(id) on delete set null,
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  unique (brand_id, trigger_event, name)
);

create table if not exists messages (
  id uuid primary key default gen_random_uuid(),
  brand_id uuid not null references brands(id) on delete cascade,
  contact_id uuid references contacts(id) on delete set null,
  campaign_id uuid references campaigns(id) on delete set null,
  automation_id uuid references automations(id) on delete set null,
  to_email text not null,
  subject text not null,
  kind text not null check (kind in ('campaign','automation','transactional')),
  resend_id text unique,
  status text not null default 'queued' check (status in ('queued','sent','delivered','bounced','complained','failed')),
  error text,
  idempotency_key text unique,
  created_at timestamptz not null default now()
);
create index if not exists messages_brand_created on messages (brand_id, created_at desc);

create table if not exists message_events (
  id uuid primary key default gen_random_uuid(),
  message_id uuid references messages(id) on delete cascade,
  resend_id text,
  type text not null,
  payload jsonb,
  created_at timestamptz not null default now()
);

-- RLS ---------------------------------------------------------------
alter table brands enable row level security;
alter table brand_members enable row level security;
alter table brand_api_keys enable row level security;
alter table contacts enable row level security;
alter table lists enable row level security;
alter table list_contacts enable row level security;
alter table templates enable row level security;
alter table campaigns enable row level security;
alter table automations enable row level security;
alter table messages enable row level security;
alter table message_events enable row level security;

create policy brands_member on brands for all to authenticated
  using (is_brand_member(id)) with check (is_brand_member(id));
create policy members_self on brand_members for select to authenticated
  using (user_id = auth.uid());
create policy keys_member on brand_api_keys for select to authenticated
  using (is_brand_member(brand_id));
create policy contacts_member on contacts for all to authenticated
  using (is_brand_member(brand_id)) with check (is_brand_member(brand_id));
create policy lists_member on lists for all to authenticated
  using (is_brand_member(brand_id)) with check (is_brand_member(brand_id));
create policy list_contacts_member on list_contacts for all to authenticated
  using (exists (select 1 from lists l where l.id = list_id and is_brand_member(l.brand_id)))
  with check (exists (select 1 from lists l where l.id = list_id and is_brand_member(l.brand_id)));
create policy templates_member on templates for all to authenticated
  using (is_brand_member(brand_id)) with check (is_brand_member(brand_id));
create policy campaigns_member on campaigns for all to authenticated
  using (is_brand_member(brand_id)) with check (is_brand_member(brand_id));
create policy automations_member on automations for all to authenticated
  using (is_brand_member(brand_id)) with check (is_brand_member(brand_id));
create policy messages_member on messages for select to authenticated
  using (is_brand_member(brand_id));
create policy message_events_member on message_events for select to authenticated
  using (exists (select 1 from messages m where m.id = message_id and is_brand_member(m.brand_id)));
