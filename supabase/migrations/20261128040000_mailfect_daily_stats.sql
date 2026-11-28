/*
# Daily engagement series

brand_daily returns one row per day (UTC) for the charts: emails sent, delivered,
unique opens and unique clicks. Runs as the caller (security invoker) so RLS
still limits it to the user's own brands.
*/
create or replace function brand_daily(p_brand uuid, p_since timestamptz)
returns table (day date, sent bigint, delivered bigint, opened bigint, clicked bigint)
language sql stable security invoker set search_path = public as $$
  select
    d::date,
    coalesce(m.sent, 0), coalesce(m.delivered, 0), coalesce(e.opened, 0), coalesce(e.clicked, 0)
  from generate_series(date_trunc('day', p_since), date_trunc('day', now()), interval '1 day') d
  left join (
    select date_trunc('day', created_at) as dy,
           count(*) filter (where status <> 'failed') as sent,
           count(*) filter (where status in ('delivered','bounced','complained')) as delivered
    from messages where brand_id = p_brand and created_at >= p_since group by 1
  ) m on m.dy = d
  left join (
    select date_trunc('day', x.created_at) as dy,
           count(distinct x.message_id) filter (where x.type = 'email.opened') as opened,
           count(distinct x.message_id) filter (where x.type = 'email.clicked') as clicked
    from message_events x join messages mm on mm.id = x.message_id
    where mm.brand_id = p_brand and x.created_at >= p_since group by 1
  ) e on e.dy = d
  order by 1;
$$;
grant execute on function brand_daily(uuid, timestamptz) to authenticated;
