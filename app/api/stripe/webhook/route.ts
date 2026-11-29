import { NextResponse } from 'next/server';
import { admin } from '@/lib/supabase';
import { verifyStripe } from '@/lib/billing';
import { optionalEnv } from '@/lib/env';

// Stripe -> Sparkcampaign. Add this URL in Stripe (Developers > Webhooks) for:
// checkout.session.completed, customer.subscription.updated, customer.subscription.deleted
export async function POST(req: Request) {
  const secret = optionalEnv('STRIPE_WEBHOOK_SECRET');
  if (!secret) return NextResponse.json({ error: 'not configured' }, { status: 503 });
  const raw = await req.text();
  if (!verifyStripe(raw, req.headers.get('stripe-signature'), secret)) return NextResponse.json({ error: 'bad signature' }, { status: 400 });
  const evt = JSON.parse(raw);
  const o = evt.data?.object ?? {};
  const db = admin();
  if (evt.type === 'checkout.session.completed' && o.metadata?.brand_id) {
    await db.from('brands').update({ plan: o.metadata.plan, plan_status: 'active', stripe_customer_id: o.customer, stripe_subscription_id: o.subscription }).eq('id', o.metadata.brand_id);
  } else if (evt.type === 'customer.subscription.updated' && o.id) {
    const plan = o.metadata?.plan;
    await db.from('brands').update({ plan_status: o.status, ...(plan && ['active', 'trialing'].includes(o.status) ? { plan } : {}) }).eq('stripe_subscription_id', o.id);
  } else if (evt.type === 'customer.subscription.deleted' && o.id) {
    await db.from('brands').update({ plan: 'free', plan_status: 'canceled', stripe_subscription_id: null }).eq('stripe_subscription_id', o.id);
  }
  return NextResponse.json({ received: true });
}
