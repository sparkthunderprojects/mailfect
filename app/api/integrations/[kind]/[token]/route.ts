import { NextResponse } from 'next/server';
import { createHmac, timingSafeEqual } from 'crypto';
import { admin } from '@/lib/supabase';
import { upsertSubscriber } from '@/lib/subscribe';
import { recordRevenue } from '@/lib/revenue';

const ok = (b: unknown = { ok: true }) => NextResponse.json(b);
function validSig(secret: string, raw: string, got: string | null) {
  if (!got) return false;
  const want = createHmac('sha256', secret).update(raw).digest('base64');
  const a = Buffer.from(want), b = Buffer.from(got);
  return a.length === b.length && timingSafeEqual(a, b);
}
const str = (v: unknown) => (typeof v === 'string' ? v : v == null ? '' : String(v));

// Shopify:     Notifications > Webhooks (or a custom app): customers/create, customers/update, orders/paid or orders/create
// WooCommerce: WooCommerce > Settings > Advanced > Webhooks: Customer created, Order created / updated
// The URL's token picks the integration; the signature proves the request really came from the shop.
export async function POST(req: Request, props: { params: Promise<{ kind: string; token: string }> }) {
  const params = await props.params;
  const db = admin();
  const { data: i } = await db.from('shop_integrations').select('*').eq('token', params.token).eq('kind', params.kind).maybeSingle();
  if (!i) return NextResponse.json({ error: 'not found' }, { status: 404 });
  const raw = await req.text();
  const sig = i.kind === 'shopify' ? req.headers.get('x-shopify-hmac-sha256') : req.headers.get('x-wc-webhook-signature');
  if (!validSig(i.secret, raw, sig)) return NextResponse.json({ error: 'bad signature' }, { status: 401 });
  let p: any;try { p = JSON.parse(raw); } catch { return NextResponse.json({ error: 'bad json' }, { status: 400 }); }
  await db.from('shop_integrations').update({ last_event_at: new Date().toISOString() }).eq('id', i.id);

  const sub = (email: string, first: string, last: string) => upsertSubscriber(db, i.brand_id, { email, first_name: first, last_name: last, source: i.kind, tags: i.tag ? [i.tag] : [], list_id: i.list_id });

  if (i.kind === 'shopify') {
    const topic = req.headers.get('x-shopify-topic') ?? '';
    if (topic.startsWith('customers/')) {
      // Only people who ticked the marketing box at checkout.
      const consent = p.email_marketing_consent?.state === 'subscribed' || p.accepts_marketing === true;
      if (!p.email || !consent || !i.add_customers) return ok({ ok: true, skipped: 'no marketing consent' });
      return ok(await sub(str(p.email), str(p.first_name), str(p.last_name)));
    }
    if (topic.startsWith('orders/')) {
      const email = str(p.email || p.contact_email || p.customer?.email);
      if (!email) return ok({ ok: true, skipped: 'no email' });
      const consent = p.buyer_accepts_marketing === true || p.customer?.email_marketing_consent?.state === 'subscribed';
      if (consent && i.add_customers) await sub(email, str(p.customer?.first_name), str(p.customer?.last_name));
      return ok(await recordRevenue(db, i.brand_id, { email, amount: Number(p.total_price), currency: str(p.currency) || 'GBP', order_ref: `shopify-${p.id}`, occurred_at: p.processed_at || p.created_at }));
    }
    return ok({ ok: true, skipped: `topic ${topic}` });
  }

  // WooCommerce: customer payloads have `email`; order payloads have `billing.email` and `total`.
  if (p.billing?.email && p.total !== undefined) {
    if (!['processing', 'completed'].includes(str(p.status))) return ok({ ok: true, skipped: `status ${p.status}` });
    return ok(await recordRevenue(db, i.brand_id, { email: str(p.billing.email), amount: Number(p.total), currency: str(p.currency) || 'GBP', order_ref: `woo-${p.id}`, occurred_at: p.date_paid_gmt ? p.date_paid_gmt + 'Z' : undefined }));
  }
  if (p.email && i.add_customers) return ok(await sub(str(p.email), str(p.first_name), str(p.last_name)));
  return ok({ ok: true, skipped: 'unrecognised payload' });
}
