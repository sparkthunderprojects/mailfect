'use server';
import { redirect } from 'next/navigation';
import { admin } from '@/lib/supabase';
import { requireMember } from '@/lib/auth';
import { PLANS, stripe } from '@/lib/billing';
import { optionalEnv } from '@/lib/env';
import { appBase } from '@/lib/send';

const back = (slug: string, q = '') => `/b/${slug}/billing${q}`;
const fail = (slug: string, e: unknown) => redirect(back(slug, `?err=${encodeURIComponent((e as Error).message)}`));

export async function startCheckout(brandId: string, slug: string, plan: string) {
  await requireMember(brandId, { role: 'admin', audit: 'billing.checkout', detail: { plan } });
  const price = PLANS[plan]?.stripeEnv ? optionalEnv(PLANS[plan].stripeEnv!) : undefined;
  if (!price) redirect(back(slug, `?err=${encodeURIComponent('That plan has no Stripe price configured yet.')}`));
  const { data: b } = await admin().from('brands').select('stripe_customer_id').eq('id', brandId).single();
  let url: string;
  try {
    const s = await stripe('checkout/sessions', {
      mode: 'subscription', 'line_items[0][price]': price!, 'line_items[0][quantity]': '1',
      success_url: `${appBase()}${back(slug, '?saved=1')}`, cancel_url: `${appBase()}${back(slug)}`,
      client_reference_id: brandId, 'metadata[brand_id]': brandId, 'metadata[plan]': plan, 'subscription_data[metadata][plan]': plan, 'subscription_data[metadata][brand_id]': brandId,
      ...(b?.stripe_customer_id ? { customer: b.stripe_customer_id } : {}),
    });
    url = s.url;
  } catch (e) { return fail(slug, e); }
  redirect(url);
}

export async function openPortal(brandId: string, slug: string) {
  await requireMember(brandId, { role: 'admin' });
  const { data: b } = await admin().from('brands').select('stripe_customer_id').eq('id', brandId).single();
  if (!b?.stripe_customer_id) redirect(back(slug, `?err=${encodeURIComponent('No subscription yet.')}`));
  let url: string;
  try { url = (await stripe('billing_portal/sessions', { customer: b!.stripe_customer_id, return_url: `${appBase()}${back(slug)}` })).url; } catch (e) { return fail(slug, e); }
  redirect(url);
}
