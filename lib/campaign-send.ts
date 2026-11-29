import { randomUUID } from 'crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { resend, appBase, type Brand, type Contact } from './send';
import { merge, withFooter, htmlToText } from './render';
import { signUnsubscribe } from './tokens';
import { applyConditions } from './builder';
import { expandRss } from './rss';
import { addUtm } from './utm';
import { emit } from './webhooks';
import { sendLimitError } from './billing';
import { resolveSegment, type Rule } from './segments';

type Campaign = {
  id: string; brand_id: string; list_id: string | null; segment_id: string | null; resend_of: string | null;
  subject: string; html: string; subject_b: string | null; html_b: string | null;
  ab_test_percent: number; ab_wait_hours: number; ab_winner: string | null; status: string; name: string; utm_enabled: boolean;
};

const BRAND_COLS = 'id, name, slug, from_name, from_email, reply_to, physical_address';
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const isAb = (c: Campaign) => !!(c.subject_b?.trim() || c.html_b?.trim());

async function byIds(db: SupabaseClient, ids: string[]): Promise<Contact[]> {
  const out: Contact[] = [];
  for (let i = 0; i < ids.length; i += 200) {
    const { data } = await db.from('contacts').select('*').in('id', ids.slice(i, i + 200));
    out.push(...((data ?? []) as Contact[]));
  }
  return out.filter((c) => c.status === 'subscribed');
}

// Who a campaign goes to: a segment, a list, the people who did not open an
// earlier campaign, or everyone subscribed. Never anyone who is not subscribed.
export async function audienceFor(db: SupabaseClient, c: Campaign): Promise<Contact[]> {
  if (c.resend_of) {
    const { data: msgs } = await db.from('messages').select('id, contact_id').eq('campaign_id', c.resend_of);
    const opened = new Set<string>();
    const ids = (msgs ?? []).map((m) => m.id);
    for (let i = 0; i < ids.length; i += 200) {
      const { data: ev } = await db.from('message_events').select('message_id').eq('type', 'email.opened').in('message_id', ids.slice(i, i + 200));
      (ev ?? []).forEach((e) => opened.add(e.message_id));
    }
    const want = (msgs ?? []).filter((m) => m.contact_id && !opened.has(m.id)).map((m) => m.contact_id as string);
    return byIds(db, [...new Set(want)]);
  }
  if (c.segment_id) {
    const { data: seg } = await db.from('segments').select('match, rules').eq('id', c.segment_id).maybeSingle();
    return seg ? byIds(db, await resolveSegment(db, c.brand_id, seg.match, seg.rules as Rule[])) : [];
  }
  if (c.list_id) {
    const { data } = await db.from('list_contacts').select('contacts(*)').eq('list_id', c.list_id);
    return (data ?? []).map((r: any) => r.contacts).filter((x: Contact | null) => x && x.status === 'subscribed');
  }
  const all: Contact[] = [];
  for (let from = 0; ; from += 1000) {
    const { data } = await db.from('contacts').select('*').eq('brand_id', c.brand_id).eq('status', 'subscribed').order('id').range(from, from + 999);
    all.push(...((data ?? []) as Contact[]));
    if (!data || data.length < 1000) break;
  }
  return all;
}

// Sends in batches of 100 through Resend's batch API: one bulk insert, one API call and
// one bulk update per 100 emails, which keeps big sends inside Worker request limits.
export async function deliver(db: SupabaseClient, brand: Brand, c: Campaign, contacts: Contact[], variant: 'a' | 'b' | null) {
  const subjectT = variant === 'b' && c.subject_b?.trim() ? c.subject_b : c.subject;
  let htmlT = await expandRss(variant === 'b' && c.html_b?.trim() ? c.html_b : c.html);
  if (c.utm_enabled) htmlT = addUtm(htmlT, { source: (brand as Brand & { slug?: string }).slug ?? brand.name, campaign: c.name }, appBase());
  const from = `${brand.from_name} <${brand.from_email}>`;
  let sent = 0, failed = 0;

  for (let i = 0; i < contacts.length; i += 100) {
    const chunk = contacts.slice(i, i + 100);
    const prepared = chunk.map((ct) => {
      const vars = { first_name: ct.first_name ?? '', last_name: ct.last_name ?? '', email: ct.email, brand: brand.name, ...ct.attributes };
      const token = signUnsubscribe(ct.id);
      const unsubscribeUrl = `${appBase()}/unsubscribe/${token}`;
      const html = withFooter(merge(applyConditions(htmlT, ct.tags), vars), { unsubscribeUrl, preferencesUrl: `${appBase()}/preferences/${token}`, address: brand.physical_address, brand: brand.name });
      return { ct, id: randomUUID(), subject: merge(subjectT, vars, false), html, unsubscribeUrl };
    });

    const rows = prepared.map((p) => ({
      id: p.id, brand_id: brand.id, contact_id: p.ct.id, campaign_id: c.id, to_email: p.ct.email,
      subject: p.subject, kind: 'campaign', variant, idempotency_key: `camp-${c.id}-${p.ct.id}`,
    }));
    const { data: inserted } = await db.from('messages').upsert(rows, { onConflict: 'idempotency_key', ignoreDuplicates: true }).select('id');
    const fresh = new Set((inserted ?? []).map((r) => r.id));
    const todo = prepared.filter((p) => fresh.has(p.id));
    if (!todo.length) continue;

    const { data, error } = await resend().batch.send(todo.map((p) => ({
      from, to: p.ct.email, subject: p.subject, html: p.html, text: htmlToText(p.html), replyTo: brand.reply_to ?? undefined,
      headers: { 'List-Unsubscribe': `<${p.unsubscribeUrl}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' },
    })));

    const results = (data as any)?.data as { id: string }[] | undefined;
    const updated = todo.map((p, k) => {
      const base = rows.find((r) => r.id === p.id)!;
      return results?.[k]?.id
        ? { ...base, status: 'sent', resend_id: results[k].id }
        : { ...base, status: 'failed', error: (error as any)?.message ?? 'send failed' };
    });
    await db.from('messages').upsert(updated, { onConflict: 'id' });
    sent += updated.filter((u) => u.status === 'sent').length;
    failed += updated.filter((u) => u.status === 'failed').length;
    if (i + 100 < contacts.length) await sleep(600); // stay under Resend's request-rate limit
  }
  return { sent, failed };
}

// Claims a draft/scheduled campaign and sends it. A/B campaigns send two small test
// groups first and wait; everything else goes to the whole audience.
export async function runCampaign(db: SupabaseClient, campaignId: string): Promise<{ ok: boolean; error?: string }> {
  const { data: c } = await db.from('campaigns').update({ status: 'sending', error: null })
    .eq('id', campaignId).in('status', ['draft', 'scheduled']).select('*').maybeSingle();
  if (!c) return { ok: false, error: 'already sent or not found' };
  const camp = c as Campaign;
  const { data: brand } = await db.from('brands').select(BRAND_COLS).eq('id', camp.brand_id).single();
  const fail = async (msg: string) => { await db.from('campaigns').update({ status: 'draft', scheduled_at: null, error: msg }).eq('id', campaignId); return { ok: false, error: msg }; };
  if (!brand?.physical_address) return fail('Add a postal address to the brand before sending marketing email (legal requirement).');

  const audience = await audienceFor(db, camp);
  if (!audience.length) return fail('No subscribed contacts match this audience.');
  const over = await sendLimitError(db, camp.brand_id, audience.length);
  if (over) return fail(over);

  if (isAb(camp) && audience.length >= 4) {
    const shuffled = [...audience].sort((a, b) => (a.id < b.id ? -1 : 1));
    const testN = Math.max(2, Math.floor((audience.length * camp.ab_test_percent) / 100));
    const half = Math.floor(testN / 2);
    const a = await deliver(db, brand as Brand, camp, shuffled.slice(0, half), 'a');
    const b = await deliver(db, brand as Brand, camp, shuffled.slice(half, half * 2), 'b');
    await db.from('campaigns').update({
      status: 'testing', recipient_count: a.sent + b.sent,
      ab_decide_at: new Date(Date.now() + camp.ab_wait_hours * 3600e3).toISOString(),
    }).eq('id', campaignId);
    return { ok: true };
  }
  const r = await deliver(db, brand as Brand, camp, audience, null);
  await db.from('campaigns').update({ status: 'sent', sent_at: new Date().toISOString(), recipient_count: r.sent }).eq('id', campaignId);
  await emit((brand as Brand).id, 'campaign.sent', { campaign_id: campaignId, name: camp.name, recipients: r.sent });
  return { ok: true };
}

// After the test window: pick the variant with the higher unique-open rate and
// send it to everyone who has not been emailed yet.
export async function decideWinner(db: SupabaseClient, campaignId: string) {
  const { data: c } = await db.from('campaigns').update({ status: 'sending' }).eq('id', campaignId).eq('status', 'testing').select('*').maybeSingle();
  if (!c) return;
  const camp = c as Campaign;
  const { data: msgs } = await db.from('messages').select('id, contact_id, variant').eq('campaign_id', campaignId);
  const done = new Set((msgs ?? []).map((m) => m.contact_id));
  const opened = new Set<string>();
  const ids = (msgs ?? []).map((m) => m.id);
  for (let i = 0; i < ids.length; i += 200) {
    const { data: ev } = await db.from('message_events').select('message_id').eq('type', 'email.opened').in('message_id', ids.slice(i, i + 200));
    (ev ?? []).forEach((e) => opened.add(e.message_id));
  }
  const rate = (v: string) => {
    const m = (msgs ?? []).filter((x) => x.variant === v);
    return m.length ? m.filter((x) => opened.has(x.id)).length / m.length : 0;
  };
  const winner: 'a' | 'b' = rate('b') > rate('a') ? 'b' : 'a';
  const { data: brand } = await db.from('brands').select(BRAND_COLS).eq('id', camp.brand_id).single();
  const rest = (await audienceFor(db, camp)).filter((x) => !done.has(x.id));
  const r = await deliver(db, brand as Brand, camp, rest, winner);
  await db.from('campaigns').update({
    status: 'sent', ab_winner: winner, sent_at: new Date().toISOString(), recipient_count: (msgs?.length ?? 0) + r.sent,
  }).eq('id', campaignId);
}
