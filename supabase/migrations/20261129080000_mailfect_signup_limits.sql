/*
# Database-backed sign-up rate limiting

signup_attempts records each form submission by IP so limits hold across servers.
Service role only (RLS on, no policies). Old rows are cleaned up by the cron job.
*/
create table if not exists public.signup_attempts (
  id bigint generated always as identity primary key,
  key text not null,
  created_at timestamptz not null default now()
);
create index if not exists signup_attempts_key_time on public.signup_attempts (key, created_at desc);
alter table public.signup_attempts enable row level security;
