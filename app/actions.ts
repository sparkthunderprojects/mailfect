'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { admin, sessionClient } from '@/lib/supabase';
import { newApiKey } from '@/lib/tokens';
import { sendToContact, sendTest, type Brand, type Contact } from '@/lib/send';
import { resolveSegment, type Rule, type RuleType } from '@/lib/segments';
import { runCampaign } from '@/lib/campaign-send';
import { enrollContact } from '@/lib/journeys';
import { requireMember } from '@/lib/auth';
import { normalisePhone } from '@/lib/sms';

export async function signOut() {
  await sessionClient().auth.signOut();
  redirect('/login');
}

export async function createBrand(form: FormData) {
  const { data: { user } } = await sessionClient().auth.getUser();
  if (!user) redirect('/login');
  // Only existing admins (or the very first user) may add brands, so an invited teammate cannot spin up their own sending.
  const { count: adminOf } = await admin().from('brand_members').select('user_id', { count: 'exact', head: true }).eq('user_id', user.id).eq('role', 'admin');
  const { count: anyBrand } = await admin().from('brands').select('id', { count: 'exact', head: true });
  if (!adminOf && anyBrand) throw new Error('Only an admin can create a brand.');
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
  await requireMember(brandId, { role: 'admin', audit: 'apikey.create' });
  const { key, hash, prefix } = newApiKey();
  await admin().from('brand_api_keys').insert({
    brand_id: brandId, label: String(form.get('label') || 'default').trim(), key_hash: hash, key_prefix: prefix,
  });
  // Shown once, never stored in plaintext.
  return { key };
}

export async function createCampaign(brandId: string, slug: string, form: FormData) {
  await requireMember(brandId);
  const aud = String(form.get('audience') ?? '');
  const listId = aud.startsWith('list:') ? aud.slice(5) : null;
  const segmentId = aud.startsWith('segment:') ? aud.slice(8) : null;
  await admin().from('campaigns').insert({
    brand_id: brandId, list_id: listId, segment_id: segmentId, name: String(form.get('name') ?? '').trim(),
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

// Sends the campaign now (batch API; A/B campaigns send their two test groups first).
// A campaign can only be claimed once, so double-clicks cannot double-send.
export async function sendCampaign(brandId: string, slug: string, campaignId: string) {
  await requireMember(brandId, { audit: 'campaign.send' });
  const r = await runCampaign(admin(), campaignId);
  revalidatePath(`/b/${slug}`);
  if (!r.ok && r.error) redirect(`/b/${slug}/campaigns/${campaignId}?err=${encodeURIComponent(r.error)}`);
}

// Saves edits to a draft/scheduled campaign: content, A/B settings and the send time.
export async function updateCampaign(brandId: string, slug: string, campaignId: string, form: FormData) {
  await requireMember(brandId);
  const aud = String(form.get('audience') ?? '');
  const when = String(form.get('scheduled_at') ?? '').trim();
  const tz = Number(form.get('tz_offset') ?? 0); // minutes, from the browser (Date.getTimezoneOffset)
  let scheduled_at: string | null = null;
  if (when) {
    const t = new Date(when + 'Z').getTime() + tz * 60000;
    if (!Number.isNaN(t)) scheduled_at = new Date(t).toISOString();
  }
  const bSubject = String(form.get('subject_b') ?? '').trim();
  const bHtml = String(form.get('html_b') ?? '').trim();
  const { error } = await admin().from('campaigns').update({
    name: String(form.get('name') ?? '').trim(), subject: String(form.get('subject') ?? '').trim(), html: String(form.get('html') ?? ''),
    list_id: aud.startsWith('list:') ? aud.slice(5) : null, segment_id: aud.startsWith('segment:') ? aud.slice(8) : null,
    subject_b: bSubject || null, html_b: bHtml || null,
    ab_test_percent: Math.min(50, Math.max(10, Number(form.get('ab_test_percent') ?? 20) || 20)),
    ab_wait_hours: Math.min(72, Math.max(1, Number(form.get('ab_wait_hours') ?? 4) || 4)),
    status: scheduled_at ? 'scheduled' : 'draft', scheduled_at, error: null, utm_enabled: form.get('utm_enabled') === 'on',
  }).eq('id', campaignId).eq('brand_id', brandId).in('status', ['draft', 'scheduled']);
  revalidatePath(`/b/${slug}`);
  redirect(`/b/${slug}/campaigns/${campaignId}?saved=${error ? 'err' : scheduled_at ? 'scheduled' : 'draft'}`);
}

export async function unscheduleCampaign(brandId: string, slug: string, campaignId: string) {
  await requireMember(brandId);
  await admin().from('campaigns').update({ status: 'draft', scheduled_at: null }).eq('id', campaignId).eq('brand_id', brandId).eq('status', 'scheduled');
  revalidatePath(`/b/${slug}`);
}

// Copies a sent campaign as a new draft aimed only at people who did not open it.
export async function resendToNonOpeners(brandId: string, slug: string, campaignId: string) {
  await requireMember(brandId);
  const db = admin();
  const { data: c } = await db.from('campaigns').select('name, subject, html').eq('id', campaignId).eq('brand_id', brandId).maybeSingle();
  if (!c) return;
  const { data: n } = await db.from('campaigns').insert({
    brand_id: brandId, name: `${c.name} (resend to non-openers)`, subject: c.subject, html: c.html, resend_of: campaignId,
  }).select('id').single();
  redirect(`/b/${slug}/campaigns/${n!.id}`);
}

// ── Contacts: CSV import / delete ────────────────────────────────────
const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export async function importContacts(brandId: string, slug: string, form: FormData) {
  await requireMember(brandId, { audit: 'contacts.import' });
  const { parseCsv } = await import('@/lib/csv');
  if (form.get('consent') !== 'on') redirect(`/b/${slug}/contacts?import=consent`);
  const file = form.get('file');
  const pasted = String(form.get('paste') ?? '').trim();
  let text = '';
  if (file instanceof File && file.size > 0) {
    if (file.size > 5_000_000) redirect(`/b/${slug}/contacts?import=toobig`);
    text = await file.text();
  } else if (pasted) {
    // Pasted lists: one per line, "email" or "email, first, last"; a header is added for the parser.
    text = pasted.includes('@') && !/^\s*email\b/i.test(pasted) ? `email,first_name,last_name\n${pasted.replace(/[;\t]/g, ',')}` : pasted;
  } else redirect(`/b/${slug}/contacts?import=nofile`);

  const rows = parseCsv(text);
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
  await requireMember(brandId, { audit: 'contact.delete' });
  await admin().from('contacts').delete().eq('id', contactId).eq('brand_id', brandId);
  revalidatePath(`/b/${slug}/contacts`);
}

export async function updateBrand(brandId: string, slug: string, form: FormData) {
  await requireMember(brandId, { role: 'admin', audit: 'brand.update' });
  const v = (k: string) => String(form.get(k) ?? '').trim();
  const fromEmail = v('from_email').toLowerCase();
  if (!v('from_name') || !EMAIL_RE.test(fromEmail)) return;
  await admin().from('brands').update({
    from_name: v('from_name'), from_email: fromEmail, sending_domain: fromEmail.split('@')[1],
    reply_to: v('reply_to') || null, physical_address: v('physical_address') || null,
    double_opt_in: form.get('double_opt_in') === 'on',
  }).eq('id', brandId);
  revalidatePath(`/b/${slug}`, 'layout');
  redirect(`/b/${slug}/settings?saved=1`);
}


// ── Phase 1: test send, tags, custom fields, segments ─────────────────
export async function sendTestCampaign(brandId: string, slug: string, campaignId: string) {
  const user = await requireMember(brandId);
  const db = admin();
  const [{ data: c }, { data: brand }] = await Promise.all([
    db.from('campaigns').select('subject, html').eq('id', campaignId).eq('brand_id', brandId).maybeSingle(),
    db.from('brands').select('id, name, from_name, from_email, reply_to, physical_address').eq('id', brandId).single(),
  ]);
  if (!c || !brand || !user.email) redirect(`/b/${slug}/campaigns?test=err`);
  const r = await sendTest({ brand: brand as Brand, to: user.email!, subject: c!.subject, html: c!.html });
  redirect(`/b/${slug}/campaigns?test=${r.ok ? 'ok' : 'err'}`);
}

const cleanTag = (t: string) => t.trim().toLowerCase().replace(/[^a-z0-9 _-]/g, '').slice(0, 40);

export async function saveContact(brandId: string, slug: string, contactId: string, form: FormData) {
  await requireMember(brandId);
  const tags = [...new Set(String(form.get('tags') ?? '').split(',').map(cleanTag).filter(Boolean))].slice(0, 50);
  const attributes: Record<string, string> = {};
  for (const line of String(form.get('attributes') ?? '').split('\n')) {
    const i = line.indexOf('=');
    if (i < 1) continue;
    const k = line.slice(0, i).trim().toLowerCase().replace(/[^a-z0-9_]/g, '_').slice(0, 40);
    if (k) attributes[k] = line.slice(i + 1).trim().slice(0, 500);
  }
  const db0 = admin();
  const { data: before } = await db0.from('contacts').select('tags, status').eq('id', contactId).eq('brand_id', brandId).maybeSingle();
  await db0.from('contacts').update({
    first_name: String(form.get('first_name') ?? '').trim() || null,
    last_name: String(form.get('last_name') ?? '').trim() || null,
    tags, attributes,
    phone: normalisePhone(String(form.get('phone') ?? '')),
    ...(form.get('sms_consent') === 'on' ? { sms_consent: true, sms_consented_at: new Date().toISOString() } : { sms_consent: false }),
  }).eq('id', contactId).eq('brand_id', brandId);
  if (before && before.status === 'subscribed') {
    for (const t of tags.filter((x) => !(before.tags ?? []).includes(x))) await enrollContact(db0, brandId, contactId, { type: 'tag', value: t });
  }
  redirect(`/b/${slug}/contacts/${contactId}?saved=1`);
}

export async function createSegment(brandId: string, slug: string, form: FormData) {
  await requireMember(brandId);
  const name = String(form.get('name') ?? '').trim();
  const match = form.get('match') === 'any' ? 'any' : 'all';
  const valid: RuleType[] = ['tag', 'list', 'source', 'joined_days', 'opened_days', 'clicked_days', 'inactive_days'];
  const rules: Rule[] = [];
  for (let i = 1; i <= 4; i++) {
    const type = String(form.get(`type${i}`) ?? '') as RuleType;
    const value = String(form.get(`value${i}`) ?? '').trim();
    if (valid.includes(type) && value) rules.push({ type, value });
  }
  if (!name || !rules.length) redirect(`/b/${slug}/segments?error=1`);
  await admin().from('segments').upsert({ brand_id: brandId, name, match, rules }, { onConflict: 'brand_id,name' });
  redirect(`/b/${slug}/segments?saved=1`);
}

export async function deleteSegment(brandId: string, slug: string, segmentId: string) {
  await requireMember(brandId, { audit: 'segment.delete' });
  await admin().from('segments').delete().eq('id', segmentId).eq('brand_id', brandId);
  revalidatePath(`/b/${slug}/segments`);
}

// Tags subscribed contacts who have not opened anything in N days so they can be targeted or cleaned.
export async function tagInactive(brandId: string, slug: string, form: FormData) {
  await requireMember(brandId);
  const days = Math.max(1, Math.min(730, Number(form.get('days') ?? 90) || 90));
  const db = admin();
  const ids = await resolveSegment(db, brandId, 'all', [{ type: 'inactive_days', value: String(days) }]);
  for (let i = 0; i < ids.length; i += 500) await db.rpc('add_tag', { p_ids: ids.slice(i, i + 500), p_tag: 'inactive' });
  for (const id of ids.slice(0, 2000)) await enrollContact(db, brandId, id, { type: 'tag', value: 'inactive' });
  revalidatePath(`/b/${slug}/contacts`);
  redirect(`/b/${slug}/contacts?tagged=${ids.length}`);
}
