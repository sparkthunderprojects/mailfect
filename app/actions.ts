'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { admin, sessionClient } from '@/lib/supabase';
import { newApiKey } from '@/lib/tokens';
import { sendToContact, type Brand, type Contact } from '@/lib/send';

// Every action re-checks that the signed-in user belongs to the brand;
// the service-role client is only used after that check passes.
async function requireMember(brandId: string) {
  const s = sessionClient();
  const { data: { user } } = await s.auth.getUser();
  if (!user) redirect('/login');
  const { data } = await s.from('brand_members').select('brand_id').eq('brand_id', brandId).eq('user_id', user.id).maybeSingle();
  if (!data) throw new Error('Not a member of this brand');
  return user;
}

export async function signOut() {
  await sessionClient().auth.signOut();
  redirect('/login');
}

export async function createBrand(form: FormData) {
  const { data: { user } } = await sessionClient().auth.getUser();
  if (!user) redirect('/login');
  const name = String(form.get('name') ?? '').trim();
  const slug = String(form.get('slug') ?? '').trim().toLowerCase().replace(/[^a-z0-9-]/g, '-');
  const fromEmail = String(form.get('from_email') ?? '').trim().toLowerCase();
  if (!name || !slug || !fromEmail) return;
  const db = admin();
  const { data: brand, error } = await db.from('brands').insert({
    name, slug, from_name: String(form.get('from_name') || name).trim(), from_email: fromEmail,
    sending_domain: fromEmail.split('@')[1],
    physical_address: String(form.get('physical_address') ?? '').trim() || null,
  }).select('id').single();
  if (error) throw new Error(error.message);
  await db.from('brand_members').insert({ brand_id: brand.id, user_id: user.id, role: 'admin' });
  redirect(`/b/${slug}`);
}

export async function addContact(brandId: string, slug: string, form: FormData) {
  await requireMember(brandId);
  const email = String(form.get('email') ?? '').trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return;
  await admin().from('contacts').upsert(
    { brand_id: brandId, email, first_name: String(form.get('first_name') ?? '').trim() || null, source: 'manual' },
    { onConflict: 'brand_id,email', ignoreDuplicates: true }
  );
  revalidatePath(`/b/${slug}`);
}

export async function saveTemplate(brandId: string, slug: string, form: FormData) {
  await requireMember(brandId);
  await admin().from('templates').upsert({
    brand_id: brandId,
    name: String(form.get('name') ?? '').trim(),
    subject: String(form.get('subject') ?? '').trim(),
    html: String(form.get('html') ?? ''),
    kind: form.get('kind') === 'transactional' ? 'transactional' : 'marketing',
    updated_at: new Date().toISOString(),
  }, { onConflict: 'brand_id,name' });
  revalidatePath(`/b/${slug}`);
}

export async function saveAutomation(brandId: string, slug: string, form: FormData) {
  await requireMember(brandId);
  const templateId = String(form.get('template_id') ?? '');
  const trigger = String(form.get('trigger_event') ?? '').trim();
  if (!templateId || !trigger) return;
  await admin().from('automations').upsert({
    brand_id: brandId, name: String(form.get('name') ?? trigger).trim(),
    trigger_event: trigger, template_id: templateId, enabled: true,
  }, { onConflict: 'brand_id,trigger_event,name' });
  revalidatePath(`/b/${slug}`);
}

export async function createApiKey(brandId: string, _prev: { key?: string }, form: FormData) {
  await requireMember(brandId);
  const { key, hash, prefix } = newApiKey();
  await admin().from('brand_api_keys').insert({
    brand_id: brandId, label: String(form.get('label') || 'default').trim(), key_hash: hash, key_prefix: prefix,
  });
  // Shown once, never stored in plaintext.
  return { key };
}

export async function createCampaign(brandId: string, slug: string, form: FormData) {
  await requireMember(brandId);
  const listId = String(form.get('list_id') ?? '') || null;
  await admin().from('campaigns').insert({
    brand_id: brandId, list_id: listId, name: String(form.get('name') ?? '').trim(),
    subject: String(form.get('subject') ?? '').trim(), html: String(form.get('html') ?? ''),
  });
  revalidatePath(`/b/${slug}`);
}

export async function createList(brandId: string, slug: string, form: FormData) {
  await requireMember(brandId);
  const name = String(form.get('name') ?? '').trim();
  if (!name) return;
  await admin().from('lists').upsert({ brand_id: brandId, name }, { onConflict: 'brand_id,name', ignoreDuplicates: true });
  revalidatePath(`/b/${slug}`);
}

// Sends to every *subscribed* contact in the campaign's list (or all
// subscribed contacts if no list). Throttled under Resend's 10 req/s limit.
// A campaign can only be sent once.
export async function sendCampaign(brandId: string, slug: string, campaignId: string) {
  await requireMember(brandId);
  const db = admin();
  const { data: claimed } = await db.from('campaigns')
    .update({ status: 'sending' }).eq('id', campaignId).eq('brand_id', brandId).eq('status', 'draft')
    .select('*').maybeSingle();
  if (!claimed) return;

  const { data: brand } = await db.from('brands')
    .select('id, name, from_name, from_email, reply_to, physical_address').eq('id', brandId).single();
  if (!brand?.physical_address) {
    await db.from('campaigns').update({ status: 'draft' }).eq('id', campaignId);
    throw new Error('Add a postal address to the brand before sending marketing email (legal requirement).');
  }

  let contacts: Contact[] = [];
  if (claimed.list_id) {
    const { data } = await db.from('list_contacts').select('contacts(*)').eq('list_id', claimed.list_id);
    contacts = (data ?? []).map((r: any) => r.contacts).filter(Boolean);
  } else {
    const { data } = await db.from('contacts').select('*').eq('brand_id', brandId);
    contacts = (data ?? []) as Contact[];
  }
  contacts = contacts.filter((c) => c.status === 'subscribed');

  let sent = 0;
  for (const c of contacts) {
    const r = await sendToContact({
      brand: brand as Brand, contact: c, subject: claimed.subject, html: claimed.html,
      kind: 'campaign', campaignId, marketing: true, idempotencyKey: `camp-${campaignId}-${c.id}`,
    });
    if (r.ok) sent++;
    await new Promise((res) => setTimeout(res, 120));
  }
  await db.from('campaigns').update({ status: 'sent', sent_at: new Date().toISOString(), recipient_count: sent }).eq('id', campaignId);
  revalidatePath(`/b/${slug}`);
}

// ── Contacts: CSV import / delete ────────────────────────────────────
const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export async function importContacts(brandId: string, slug: string, form: FormData) {
  await requireMember(brandId);
  const { parseCsv } = await import('@/lib/csv');
  if (form.get('consent') !== 'on') redirect(`/b/${slug}/contacts?import=consent`);
  const file = form.get('file');
  if (!(file instanceof File) || file.size === 0) redirect(`/b/${slug}/contacts?import=nofile`);
  if (file.size > 5_000_000) redirect(`/b/${slug}/contacts?import=toobig`);

  const rows = parseCsv(await file.text());
  if (rows.length < 2) redirect(`/b/${slug}/contacts?import=empty`);
  const head = rows[0].map((h) => h.trim().toLowerCase().replace(/[\s-]+/g, '_'));
  const col = (...names: string[]) => head.findIndex((h) => names.includes(h));
  const iEmail = col('email', 'email_address', 'e_mail');
  if (iEmail < 0) redirect(`/b/${slug}/contacts?import=noemail`);
  const iFirst = col('first_name', 'firstname', 'first'), iLast = col('last_name', 'lastname', 'last');

  const seen = new Set<string>();
  const valid: { brand_id: string; email: string; first_name: string | null; last_name: string | null; source: string }[] = [];
  let invalid = 0;
  for (const r of rows.slice(1)) {
    const email = (r[iEmail] ?? '').trim().toLowerCase();
    if (!EMAIL_RE.test(email)) { invalid++; continue; }
    if (seen.has(email)) continue;
    seen.add(email);
    valid.push({
      brand_id: brandId, email, source: 'import',
      first_name: iFirst >= 0 ? (r[iFirst] ?? '').trim() || null : null,
      last_name: iLast >= 0 ? (r[iLast] ?? '').trim() || null : null,
    });
  }

  const db = admin();
  // ignoreDuplicates: an existing contact (possibly unsubscribed) is never overwritten or re-subscribed.
  for (let i = 0; i < valid.length; i += 500) {
    await db.from('contacts').upsert(valid.slice(i, i + 500), { onConflict: 'brand_id,email', ignoreDuplicates: true });
  }

  const listName = String(form.get('list_name') ?? '').trim();
  if (listName) {
    const { data: list } = await db.from('lists')
      .upsert({ brand_id: brandId, name: listName }, { onConflict: 'brand_id,name' }).select('id').single();
    if (list) {
      const emails = valid.map((v) => v.email);
      for (let i = 0; i < emails.length; i += 500) {
        const { data: found } = await db.from('contacts').select('id').eq('brand_id', brandId).in('email', emails.slice(i, i + 500));
        if (found?.length) await db.from('list_contacts').upsert(
          found.map((c) => ({ list_id: list.id, contact_id: c.id })), { onConflict: 'list_id,contact_id', ignoreDuplicates: true });
      }
    }
  }
  revalidatePath(`/b/${slug}/contacts`);
  redirect(`/b/${slug}/contacts?import=ok&n=${valid.length}&bad=${invalid}`);
}

export async function deleteContact(brandId: string, slug: string, contactId: string) {
  await requireMember(brandId);
  await admin().from('contacts').delete().eq('id', contactId).eq('brand_id', brandId);
  revalidatePath(`/b/${slug}/contacts`);
}

export async function updateBrand(brandId: string, slug: string, form: FormData) {
  await requireMember(brandId);
  const v = (k: string) => String(form.get(k) ?? '').trim();
  const fromEmail = v('from_email').toLowerCase();
  if (!v('from_name') || !EMAIL_RE.test(fromEmail)) return;
  await admin().from('brands').update({
    from_name: v('from_name'), from_email: fromEmail, sending_domain: fromEmail.split('@')[1],
    reply_to: v('reply_to') || null, physical_address: v('physical_address') || null,
  }).eq('id', brandId);
  revalidatePath(`/b/${slug}`, 'layout');
  redirect(`/b/${slug}/settings?saved=1`);
}
