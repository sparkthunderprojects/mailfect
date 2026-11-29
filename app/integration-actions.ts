'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { randomBytes } from 'crypto';
import { admin } from '@/lib/supabase';
import { requireMember } from '@/lib/auth';
import { EVENTS, newSecret, pingEndpoint, safeWebhookUrl } from '@/lib/webhooks';

const back = (slug: string, q = '') => `/b/${slug}/integrations${q}`;

export async function addWebhook(brandId: string, slug: string, form: FormData) {
  await requireMember(brandId, { role: 'admin', audit: 'webhook.add' });
  const url = safeWebhookUrl(String(form.get('url') ?? ''));
  if (!url) redirect(back(slug, `?err=${encodeURIComponent('Use a public https:// address (not localhost or a private IP).')}`));
  const events = form.getAll('events').map(String).filter((e) => (EVENTS as readonly string[]).includes(e));
  await admin().from('webhook_endpoints').insert({ brand_id: brandId, url, events, secret: newSecret() });
  revalidatePath(back(slug));
  redirect(back(slug, '?saved=webhook'));
}

export async function deleteWebhook(brandId: string, slug: string, id: string) {
  await requireMember(brandId, { role: 'admin', audit: 'webhook.delete' });
  await admin().from('webhook_endpoints').delete().eq('id', id).eq('brand_id', brandId);
  revalidatePath(back(slug));
  redirect(back(slug));
}

export async function toggleWebhook(brandId: string, slug: string, id: string, active: boolean) {
  await requireMember(brandId, { role: 'admin', audit: 'webhook.toggle' });
  await admin().from('webhook_endpoints').update({ active }).eq('id', id).eq('brand_id', brandId);
  revalidatePath(back(slug));
  redirect(back(slug));
}

export async function testWebhook(brandId: string, slug: string, id: string) {
  await requireMember(brandId, { role: 'admin', audit: 'webhook.test' });
  const { data: ep } = await admin().from('webhook_endpoints').select('id, brand_id, url, secret').eq('id', id).eq('brand_id', brandId).maybeSingle();
  if (!ep) redirect(back(slug));
  const r = await pingEndpoint(ep!);
  revalidatePath(back(slug));
  redirect(back(slug, `?ping=${r.error ? encodeURIComponent(r.error) : 'ok'}`));
}

export async function addShop(brandId: string, slug: string, form: FormData) {
  await requireMember(brandId, { role: 'admin', audit: 'shop.connect' });
  const kind = String(form.get('kind'));
  if (kind !== 'shopify' && kind !== 'woocommerce') redirect(back(slug));
  const secret = String(form.get('secret') ?? '').trim();
  if (secret.length < 8) redirect(back(slug, `?err=${encodeURIComponent('The signing secret must be at least 8 characters.')}`));
  const list = String(form.get('list_id') ?? '');
  await admin().from('shop_integrations').insert({
    brand_id: brandId, kind, secret, token: randomBytes(18).toString('base64url'),
    tag: String(form.get('tag') ?? '').trim().toLowerCase().slice(0, 40) || null, list_id: list || null, add_customers: form.get('add_customers') === 'on',
  });
  revalidatePath(back(slug));
  redirect(back(slug, '?saved=shop'));
}

export async function deleteShop(brandId: string, slug: string, id: string) {
  await requireMember(brandId, { role: 'admin', audit: 'shop.remove' });
  await admin().from('shop_integrations').delete().eq('id', id).eq('brand_id', brandId);
  revalidatePath(back(slug));
  redirect(back(slug));
}
