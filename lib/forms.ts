import { emit } from './webhooks';
import type { SupabaseClient } from '@supabase/supabase-js';
import { enrollContact } from './journeys';
import { sendConfirmation, type Brand, type Contact } from './send';

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
export const slugify = (s: string) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50);

// Best-effort per-IP throttle (per server instance). Real abuse protection is the honeypot
// plus Cloudflare in front; this just stops a trivial loop.
const hits = new Map<string, number[]>();
export function throttled(ip: string, max = 12, windowMs = 60_000): boolean {
  const now = Date.now();
  const list = (hits.get(ip) ?? []).filter((t) => now - t < windowMs);
  list.push(now); hits.set(ip, list);
  if (hits.size > 5000) hits.clear();
  return list.length > max;
}

// Database-backed limits (shared across servers): per visitor, and a cap on confirmation emails per brand per hour.
const IP_MAX = 6, IP_WINDOW_MIN = 10;
const HOURLY_CAP = Number(process.env.SIGNUP_HOURLY_CAP) || 60;
export async function signupBlocked(db: SupabaseClient, brandId: string, ip: string): Promise<string | null> {
  const key = `ip:${ip}`;
  await db.from('signup_attempts').insert({ key });
  const since = new Date(Date.now() - IP_WINDOW_MIN * 60_000).toISOString();
  const { count } = await db.from('signup_attempts').select('id', { count: 'exact', head: true }).eq('key', key).gte('created_at', since);
  if ((count ?? 0) > IP_MAX) return 'Too many attempts. Please try again in a few minutes.';
  const hour = new Date(Date.now() - 3600_000).toISOString();
  const { count: sent } = await db.from('contacts').select('id', { count: 'exact', head: true }).eq('brand_id', brandId).gte('confirmation_sent_at', hour);
  if ((sent ?? 0) >= HOURLY_CAP) return 'We are getting a lot of sign-ups right now. Please try again in an hour.';
  return null;
}

type Form = { id: string; brand_id: string; slug: string; list_id: string | null; tag: string | null; success_message: string; redirect_url: string | null; status: string; consent_text: string | null; privacy_url: string | null };
export type Meta = { ip?: string; ua?: string; url?: string; source?: string; consent?: string };

export const defaultConsent = (brand: string) => `By subscribing you agree to receive emails from ${brand}. You can unsubscribe at any time.`;

// Creates (or finds) the contact behind a form sign-up. Never re-subscribes someone who unsubscribed.
export async function submitForm(db: SupabaseClient, form: Form, input: { email?: string; first_name?: string; last_name?: string; website?: string }, meta: Meta = {}) {
  if (input.website) return { ok: true as const }; // honeypot: bots fill the hidden field; pretend success
  const email = (input.email ?? '').trim().toLowerCase();
  if (!EMAIL_RE.test(email) || email.length > 254) return { ok: false as const, error: 'Please enter a valid email address.' };
  if (form.status !== 'active') return { ok: false as const, error: 'This form is not accepting sign-ups right now.' };

  const { data: brand } = await db.from('brands').select('id, name, from_name, from_email, reply_to, physical_address, double_opt_in').eq('id', form.brand_id).single();
  if (!brand) return { ok: false as const, error: 'Something went wrong.' };
  const tag = form.tag ? form.tag.trim().toLowerCase().replace(/[^a-z0-9 _-]/g, '').slice(0, 40) : '';

  let { data: contact } = await db.from('contacts').select('*').eq('brand_id', brand.id).eq('email', email).maybeSingle();
  let created = false;
  if (!contact) {
    const { data: c, error } = await db.from('contacts').insert({
      consent_ip: meta.ip?.slice(0, 64) ?? null, consent_user_agent: meta.ua?.slice(0, 300) ?? null, consent_url: meta.url?.slice(0, 300) ?? null,
      consent_text: (meta.consent?.trim() || form.consent_text?.trim() || defaultConsent(brand.name)).slice(0, 600),
      brand_id: brand.id, email, source: `form:${form.slug}${meta.source ? ':' + meta.source.toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 40) : ''}`, status: brand.double_opt_in ? 'pending' : 'subscribed',
      first_name: (input.first_name ?? '').trim().slice(0, 80) || null, last_name: (input.last_name ?? '').trim().slice(0, 80) || null,
      consented_at: brand.double_opt_in ? null : new Date().toISOString(),
    }).select('*').single();
    if (error) return { ok: false as const, error: 'Something went wrong. Please try again.' };
    contact = c; created = true;
  }
  // They have a site account but never joined the list: this sign-up is their opt-in.
  if (!created && (contact as Contact).status === 'account') {
    const { data: up } = await db.from('contacts').update({
      status: brand.double_opt_in ? 'pending' : 'subscribed', consented_at: brand.double_opt_in ? null : new Date().toISOString(),
      consent_ip: meta.ip?.slice(0, 64) ?? null, consent_user_agent: meta.ua?.slice(0, 300) ?? null, consent_url: meta.url?.slice(0, 300) ?? null,
      consent_text: (meta.consent?.trim() || form.consent_text?.trim() || defaultConsent(brand.name)).slice(0, 600),
    }).eq('id', (contact as Contact).id).select('*').single();
    if (up) { contact = up; created = true; }
  }
  const status = (contact as Contact).status;
  // Still waiting for confirmation: send the email again (at most once every 10 minutes).
  if (!created && status === 'pending') {
    const last = (contact as any).confirmation_sent_at ? new Date((contact as any).confirmation_sent_at).getTime() : 0;
    if (Date.now() - last > 10 * 60_000) await sendConfirmation(brand as Brand, contact as Contact);
    return { ok: true as const, redirect: form.redirect_url, pending: true };
  }
  if (['unsubscribed', 'bounced', 'complained'].includes(status)) return { ok: true as const, redirect: form.redirect_url }; // never re-subscribe silently

  if (form.list_id) await db.from('list_contacts').upsert({ list_id: form.list_id, contact_id: contact!.id }, { onConflict: 'list_id,contact_id', ignoreDuplicates: true });
  if (tag) {
    await db.rpc('add_tag', { p_ids: [contact!.id], p_tag: tag });
    if (status === 'subscribed') await enrollContact(db, brand.id, contact!.id, { type: 'tag', value: tag });
  }
  if (created) {
    if (brand.double_opt_in) await sendConfirmation(brand as Brand, contact as Contact);
    else { await enrollContact(db, brand.id, contact!.id, { type: 'signup' }); await emit(brand.id, 'contact.subscribed', { email, contact_id: contact!.id, source: `form:${form.slug}` }); }
  }
  return { ok: true as const, redirect: form.redirect_url, pending: created && !!brand.double_opt_in };
}
