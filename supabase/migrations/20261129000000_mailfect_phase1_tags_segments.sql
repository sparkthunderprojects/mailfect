/*
# Phase 1: tags and segments

- contacts.tags: free-form labels per contact.
- segments: saved audiences defined by rules (match all/any), evaluated in the app.
- campaigns.segment_id: send a campaign to a segment.
*/
alter table contacts add column if not exists tags text[] not null default '{}';
create index if not exists contacts_tags_gin on contacts using gin (tags);

create table if not exists segments (
  id uuid primary key default gen_random_uuid(),
  brand_id uuid not null references brands(id) on delete cascade,
  name text not null,
  match text not null default 'all' check (match in ('all','any')),
  rules jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  unique (brand_id, name)
);
alter table segments enable row level security;
create policy segments_member on segments for all to authenticated
  using (is_brand_member(brand_id)) with check (is_brand_member(brand_id));

alter table campaigns add column if not exists segment_id uuid references segments(id) on delete set null;
