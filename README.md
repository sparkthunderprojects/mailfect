# Sparkcampaign

Multi-brand email marketing and transactional email, built on Next.js, Supabase and Resend.
One install serves every business: each **brand** has its own sending address, contacts, lists,
templates, automations, campaigns and API keys.

## How other apps use it

Any app (Knightverge, Miss Petty, ...) sends an event with a brand API key:

```bash
curl -X POST https://YOUR-MAILFECT-URL/api/v1/events \
  -H "Authorization: Bearer mfk_..." -H "Content-Type: application/json" \
  -d '{"event":"user.signed_up","email":"fan@example.com","first_name":"Ada","event_id":"<unique id>"}'
```

Sparkcampaign upserts the contact, then runs every enabled automation for that event (for example the
"Welcome" template). `event_id` makes retries safe: the same event never sends twice.

Transactional sends by template name: `POST /api/v1/send` with
`{"template":"Order confirmation","to":"a@b.com","data":{...},"idempotency_key":"order-123"}`.

## Setup

1. Create a Supabase project, then run `supabase/migrations/*.sql` against it.
2. Copy `.env.example` to `.env.local` and fill it in.
3. In Resend: verify the brand's sending domain, create an API key, and add a webhook pointing at
   `https://YOUR-MAILFECT-URL/api/webhooks/resend` (events: delivered, bounced, complained,
   opened, clicked). Put its signing secret in `RESEND_WEBHOOK_SECRET`.
4. Create your admin user in Supabase Auth, then `npm run dev` and sign in.
5. Create a brand, a transactional template, an automation (`user.signed_up` -> template) and an API key.

## Compliance built in

- Marketing mail only goes to `subscribed` contacts; bounces and spam complaints suppress automatically.
- Every marketing email gets an unsubscribe link plus one-click `List-Unsubscribe` headers.
- Sending a campaign requires the brand's postal address.
- Unsubscribe links use a confirm page so email scanners can't unsubscribe people by prefetching.
- Transactional templates never carry marketing content or an unsubscribe footer.

## Known limits

Campaign sends run inside one request, throttled under Resend's rate limit. Fine for lists of a few
thousand; for larger lists move `sendCampaign` onto a queue or Resend broadcasts.
