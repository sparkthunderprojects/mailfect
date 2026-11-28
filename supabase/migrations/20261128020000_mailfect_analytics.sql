/*
# Engagement analytics

- message_events.event_id: the webhook delivery id (svix-id) so a retried
  webhook can never be counted twice.
- campaign_stats / brand_stats: aggregate counts. They run as the caller
  (security invoker), so row-level security still limits them to brands the
  signed-in user belongs to.
*/

alter table message_events add column if not exists event_id text;
create unique index if not exists message_events_event_id_key on message_events (event_id) where event_id is not null;
create index if not exists message_events_message_type on message_events (message_id, type);

create or replace function campaign_stats(p_campaign uuid)
returns table (sent bigint, delivered bigint, opened bigint, clicked bigint, bounced bigint, complained bigint, total_opens bigint, total_clicks bigint)
language sql stable security invoker set search_path = public as $$
  select
    count(distinct m.id) filter (where m.status <> 'failed'),
    count(distinct m.id) filter (where m.status in ('delivered','bounced','complained') or exists (select 1 from message_events x where x.message_id = m.id and x.type = 'email.delivered')),
    count(distinct e.message_id) filter (where e.type = 'email.opened'),
    count(distinct e.message_id) filter (where e.type = 'email.clicked'),
    count(distinct m.id) filter (where m.status = 'bounced'),
    count(distinct m.id) filter (where m.status = 'complained'),
    count(e.id) filter (where e.type = 'email.opened'),
    count(e.id) filter (where e.type = 'email.clicked')
  from messages m
  left join message_events e on e.message_id = m.id
  where m.campaign_id = p_campaign;
$$;

create or replace function brand_stats(p_brand uuid, p_since timestamptz)
returns table (sent bigint, delivered bigint, opened bigint, clicked bigint, bounced bigint, complained bigint)
language sql stable security invoker set search_path = public as $$
  select
    count(distinct m.id) filter (where m.status <> 'failed'),
    count(distinct m.id) filter (where m.status in ('delivered','bounced','complained') or exists (select 1 from message_events x where x.message_id = m.id and x.type = 'email.delivered')),
    count(distinct e.message_id) filter (where e.type = 'email.opened'),
    count(distinct e.message_id) filter (where e.type = 'email.clicked'),
    count(distinct m.id) filter (where m.status = 'bounced'),
    count(distinct m.id) filter (where m.status = 'complained')
  from messages m
  left join message_events e on e.message_id = m.id
  where m.brand_id = p_brand and m.created_at >= p_since;
$$;

grant execute on function campaign_stats(uuid) to authenticated;
grant execute on function brand_stats(uuid, timestamptz) to authenticated;
