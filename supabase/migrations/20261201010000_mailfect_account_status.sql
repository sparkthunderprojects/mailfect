-- Having a website account is not a newsletter subscription.
-- 'account' = we hold the address because they made an account on a brand's site
-- (transactional email only: welcome, receipts). They become 'pending' then
-- 'subscribed' only by choosing to join the list and confirming it.
do $$
declare c text;
begin
  select conname into c from pg_constraint where conrelid = 'contacts'::regclass and contype = 'c' and pg_get_constraintdef(oid) ilike '%unsubscribed%';
  if c is not null then execute format('alter table contacts drop constraint %I', c); end if;
  alter table contacts add constraint contacts_status_check check (status in ('subscribed','unsubscribed','bounced','complained','pending','account'));
end $$;
