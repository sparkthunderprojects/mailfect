import type { SupabaseClient } from '@supabase/supabase-js';
import { createHmac, timingSafeEqual } from 'crypto';
import { optionalEnv } from './env';

// Placeholder limits and prices: edit freely. 'internal' is the default for your own brands (no limits).
export const PLANS: Record<string, { name: string; emails: number; contacts: number; price: string; stripeEnv?: string }> = {
  internal: { name: 'Internal', emails: Infinity, contacts: Infinity, price: 'No charge' },
  free: { name: 'Free', emails: 1000, contacts: 500, price: '£0' },
  starter: { name: 'Starter', emails: 15000, contacts: 2500, price: '£15 / month', stripeEnv: 'STRIPE_PRICE_STARTER' },
  pro: { name: 'Pro', emails: 200000, contacts: 25000, price: '£59 / month', stripeEnv: 'STRIPE_PRICE_PRO' },
};
export const planOf = (k?: string | null) => PLANS[k ?? 'internal'] ?? PLANS['internal'];
export const stripeConfigured = () => !!optionalEnv('STRIPE_SECRET_KEY');

export async function monthlyUsage(db: SupabaseClient, brandId: string) {
  const start = new Date(); start.setUTCDate(1); start.setUTCHours(0, 0, 0, 0);
  const { count } = await db.from('messages').select('id', { count: 'exact', head: true }).eq('brand_id', brandId).neq('status', 'failed').gte('created_at', start.toISOString());
  return count ?? 0;
}

// Returns an error message if sending `n` more emails would pass this month's plan limit.
export async function sendLimitError(db: SupabaseClient, brandId: string, n: number): Promise<string | null> {
  const { data: b } = await db.from('brands').select('plan').eq('id', brandId).single();
  const plan = planOf(b?.plan);
  if (plan.emails === Infinity) return null;
  const used = await monthlyUsage(db, brandId);
  return used + n > plan.emails ? `This would pass your ${plan.name} plan's monthly limit of ${plan.emails.toLocaleString()} emails (${used.toLocaleString()} already sent this month). Upgrade on the Billing page.` : null;
}

export async function stripe(path: string, params: Record<string, string>) {
  const key = optionalEnv('STRIPE_SECRET_KEY');
  if (!key) throw new Error('Stripe is not connected yet');
  const res = await fetch(`https://api.stripe.com/v1/${path}`, {
    method: 'POST', headers: { authorization: `Bearer ${key}`, 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(params),
  });
  const j = (await res.json()) as any;
  if (!res.ok) throw new Error(j?.error?.message ?? `Stripe error ${res.status}`);
  return j;
}

// Stripe-Signature: t=<unix>,v1=<hex hmac of "t.payload">; reject anything older than 5 minutes.
export function verifyStripe(raw: string, header: string | null, secret: string): boolean {
  if (!header) return false;
  const parts = Object.fromEntries(header.split(',').map((p) => p.split('=') as [string, string]));
  const t = Number(parts['t']); const v1 = parts['v1'];
  if (!t || !v1 || Math.abs(Date.now() / 1000 - t) > 300) return false;
  const want = createHmac('sha256', secret).update(`${t}.${raw}`).digest('hex');
  const a = Buffer.from(want), b = Buffer.from(v1);
  return a.length === b.length && timingSafeEqual(a, b);
}
