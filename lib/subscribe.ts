import type { SupabaseClient } from '@supabase/supabase-js';
import { sendConfirmation, type Brand, type Contact } from './send';
import { enrollContact } from './journeys';
import { emit } from './webhooks';

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const cleanTag = (t: string) => t.trim().toLowerCase().replace(/[^a-z0-9 _-]/g, '').slice(0, 40);

// Adds a person who has already given consent elsewhere (API call, shop checkout).
// Respects double opt-in and never re-subscribes someone who unsubscribed, bounced or complained.
export async function upsertSubscriber(db: SupabaseClient, brandId: string, a: { email: string; first_name?: string | null; last_name?: string | null; source: string; tags?: string[]; list_id?: string | null }) {
  const email = a.email.trim().toLowerCase();
  if (!EMAIL_RE.test(email) || email.length > 254) return { ok: false as const, error: 'invalid email' };
  const { data: brand } = await db.from('brands').select('id, name, from_name, from_email, reply_to, physical_address, double_opt_in').eq('id', brandId).single();
  if (!brand) return { ok: false as const, error: 'brand not found' };

  let { data: contact } = await db.from('contacts').select('*').eq('brand_id', brandId).eq('email', email).maybeSingle();
  let created = false;
  if (!contact) {
    const { data: c, error } = await db.from('contacts').insert({
      brand_id: brandId, email, source: a.source.slice(0, 60), status: brand.double_opt_in ? 'pending' : 'subscribed',
      first_name: a.first_name?.trim().slice(0, 80) || null, last_name: a.last_name?.trim().slice(0, 80) || null,
      consented_at: brand.double_opt_in ? null : new Date().toISOString(),
    }).select('*').single();
    if (error) return { ok: false as const, error: error.message };
    contact = c; created = true;
  }
  if (!created && (contact as Contact).status === 'account') {
    const { data: up } = await db.from('contacts').update({
      status: brand.double_opt_in ? 'pending' : 'subscribed', consented_at: brand.double_opt_in ? null : new Date().toISOString(),
    }).eq('id', (contact as Contact).id).select('*').single();
    if (up) { contact = up; created = true; }
  }
  const status = (contact as Contact).status as string;
  if (['unsubscribed', 'bounced', 'complained'].includes(status)) return { ok: true as const, contact_id: contact!.id as string, created: false, status };

  if (a.list_id) await db.from('list_contacts').upsert({ list_id: a.list_id, contact_id: contact!.id }, { onConflict: 'list_id,contact_id', ignoreDuplicates: true });
  for (const raw of a.tags ?? []) {
    const tag = cleanTag(raw); if (!tag) continue;
    await db.rpc('add_tag', { p_ids: [contact!.id], p_tag: tag });
    if (status === 'subscribed') await enrollContact(db, brandId, contact!.id, { type: 'tag', value: tag });
  }
  if (created) {
    if (brand.double_opt_in) await sendConfirmation(brand as Brand, contact as Contact);
    else { await enrollContact(db, brandId, contact!.id, { type: 'signup' }); await emit(brandId, 'contact.subscribed', { email, contact_id: contact!.id, source: a.source }); }
  }
  return { ok: true as const, contact_id: contact!.id as string, created, status };
}
