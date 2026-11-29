/*
# Phase 1b and 2: scheduling, A/B tests, double opt-in, background dispatch

- contacts.status gains 'pending' (waiting for double opt-in confirmation).
- campaigns: scheduled_at, A/B test settings, resend_of (resend to non-openers),
  statuses 'scheduled' and 'testing'.
- messages.variant: which A/B variant a message was.
- brands.double_opt_in.
- add_tag(): bulk tagging helper.
- mailfect_cron + a pg_cron job that calls the app every minute so scheduled
  campaigns and A/B winners are dispatched without anyone clicking anything.
*/
do $$
declare c text;
begin
  select conname into c from pg_constraint where conrelid = 'contacts'::regclass and contype = 'c' and pg_get_constraintdef(oid) ilike '%unsubscribed%';
  if c is not null then execute format('alter table contacts drop constraint %I', c); end if;
  alter table contacts add constraint contacts_status_check check (status in ('subscribed','unsubscribed','bounced','complained','pending'));
  select conname into c from pg_constraint where conrelid = 'campaigns'::regclass and contype = 'c' and pg_get_constraintdef(oid) ilike '%draft%';
  if c is not null then execute format('alter table campaigns drop constraint %I', c); end if;
  alter table campaigns add constraint campaigns_status_check check (status in ('draft','scheduled','sending','testing','sent','failed'));
end $$;

alter table campaigns
  add column if not exists scheduled_at timestamptz,
  add column if not exists resend_of uuid references campaigns(id) on delete set null,
  add column if not exists subject_b text,
  add column if not exists html_b text,
  add column if not exists ab_test_percent int not null default 20 check (ab_test_percent between 2 and 100),
  add column if not exists ab_wait_hours int not null default 4 check (ab_wait_hours between 1 and 72),
  add column if not exists ab_winner text check (ab_winner in ('a','b')),
  add column if not exists ab_decide_at timestamptz,
  add column if not exists error text;
create index if not exists campaigns_due on campaigns (status, scheduled_at);

alter table messages add column if not exists variant text check (variant in ('a','b'));
alter table brands add column if not exists double_opt_in boolean not null default false;

create or replace function add_tag(p_ids uuid[], p_tag text) returns void
language sql security invoker set search_path = public as $$
  update contacts set tags = array_append(tags, p_tag) where id = any(p_ids) and not (p_tag = any(tags));
$$;

create table if not exists mailfect_cron (key text primary key, value text not null);
alter table mailfect_cron enable row level security;  -- no policies: only the service role can read it
insert into mailfect_cron (key, value) values ('secret', replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''))
  on conflict (key) do nothing;
insert into mailfect_cron (key, value) values ('url', 'https://mailfect.waheed-e31.workers.dev')
  on conflict (key) do nothing;

create extension if not exists pg_net;
create extension if not exists pg_cron;
select cron.unschedule('mailfect-dispatch') where exists (select 1 from cron.job where jobname = 'mailfect-dispatch');
select cron.schedule('mailfect-dispatch', '* * * * *', $job$
  select net.http_post(
    url := (select value from mailfect_cron where key = 'url') || '/api/cron/dispatch',
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || (select value from mailfect_cron where key = 'secret')),
    body := '{}'::jsonb
  );
$job$);
