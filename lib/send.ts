import { Resend } from 'resend';
import { admin } from './supabase';
import { merge, withFooter, htmlToText } from './render';
import { signUnsubscribe, signConfirm } from './tokens';
import { applyConditions } from './builder';
import { expandRss } from './rss';
import { env, optionalEnv } from './env';
import { kitForBrand, emailCard, button, esc } from './email-brand';
import { sendViaCloudflare } from './cf-email';

export type Brand = {
  id: string; name: string; from_name: string; from_email: string;
  reply_to: string | null; physical_address: string | null;
};
export type Contact = {
  id: string; email: string; first_name: string | null; last_name: string | null;
  status: string; attributes: Record<string, unknown>; tags?: string[];
};

let _resend: Resend | null = null;
export const resend = () => (_resend ??= new Resend(env('RESEND_API_KEY')));
export const appBase = () => (optionalEnv('NEXT_PUBLIC_APP_URL') ?? '').replace(/\/$/, '');

const appUrl = () => (optionalEnv('NEXT_PUBLIC_APP_URL') ?? '').replace(/\/$/, '');

type SendArgs = {
  brand: Brand;
  contact: Contact;
  subject: string;
  html: string;
  kind: 'campaign' | 'automation' | 'transactional';
  campaignId?: string;
  automationId?: string;
  journeyId?: string;
  data?: Record<string, unknown>;
  idempotencyKey?: string;
  // Transactional mail (confirmations, receipts) is always allowed to a
  // valid contact; marketing mail is never sent to anyone not subscribed.
  marketing: boolean;
};

export async function sendToContact(a: SendArgs): Promise<{ ok: boolean; id?: string; error?: string }> {
  const db = admin();
  if (a.marketing && a.contact.status !== 'subscribed') return { ok: false, error: `contact is ${a.contact.status}` };
  if (!a.marketing && ['bounced', 'complained'].includes(a.contact.status)) {
    return { ok: false, error: `contact is ${a.contact.status}` };
  }

  const vars = {
    first_name: a.contact.first_name ?? '',
    last_name: a.contact.last_name ?? '',
    email: a.contact.email,
    brand: a.brand.name,
    ...a.contact.attributes,
    ...(a.data ?? {}),
  };
  const unsubscribeUrl = `${appUrl()}/unsubscribe/${signUnsubscribe(a.contact.id)}`;
  let html = merge(applyConditions(await expandRss(a.html), a.contact.tags), vars);
  if (a.marketing) html = withFooter(html, { unsubscribeUrl, preferencesUrl: `${appUrl()}/preferences/${signUnsubscribe(a.contact.id)}`, address: a.brand.physical_address, brand: a.brand.name });
  const subject = merge(a.subject, vars, false);

  // Reserve the message row first: the idempotency key makes a retried
  // request (e.g. a duplicate signup webhook) a no-op instead of a second email.
  const { data: msg, error: insErr } = await db
    .from('messages')
    .insert({
      brand_id: a.brand.id, contact_id: a.contact.id, campaign_id: a.campaignId ?? null,
      automation_id: a.automationId ?? null, journey_id: a.journeyId ?? null, to_email: a.contact.email, subject, kind: a.kind,
      idempotency_key: a.idempotencyKey ?? null,
    })
    .select('id')
    .single();
  if (insErr) {
    if (insErr.code === '23505') return { ok: true, error: 'duplicate, already sent' };
    return { ok: false, error: insErr.message };
  }

  const from = `${a.brand.from_name} <${a.brand.from_email}>`;
  const headers: Record<string, string> = a.marketing
    ? { 'List-Unsubscribe': `<${unsubscribeUrl}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' }
    : {};

  // Transactional mail goes through Cloudflare Email Service; if Cloudflare cannot send it
  // (binding missing, or the brand's domain is not onboarded yet) it falls back to Resend
  // so nothing is lost. Marketing mail always goes through Resend.
  if (!a.marketing) {
    const cf = await sendViaCloudflare({ from, to: a.contact.email, subject, html, text: htmlToText(html), replyTo: a.brand.reply_to ?? undefined });
    if (cf.ok) {
      await db.from('messages').update({ status: 'sent', resend_id: cf.id ? `cf_${cf.id}` : null, error: null }).eq('id', msg.id);
      return { ok: true, id: cf.id };
    }
    console.warn('transactional email via Cloudflare failed, falling back to Resend:', cf.error);
  }

  const { data, error } = await resend().emails.send(
    { from, to: a.contact.email, subject, html, text: htmlToText(html), replyTo: a.brand.reply_to ?? undefined, headers },
    a.idempotencyKey ? { idempotencyKey: a.idempotencyKey } : undefined
  );

  if (error || !data) {
    await db.from('messages').update({ status: 'failed', error: error?.message ?? 'unknown' }).eq('id', msg.id);
    return { ok: false, error: error?.message ?? 'send failed' };
  }
  await db.from('messages').update({ status: 'sent', resend_id: data.id }).eq('id', msg.id);
  return { ok: true, id: data.id };
}

// Sends a one-off preview to the signed-in person. Not recorded as a campaign message
// and never touches a contact, so tests cannot affect reports or lists.
export async function sendTest(a: { brand: Brand; to: string; subject: string; html: string }): Promise<{ ok: boolean; error?: string }> {
  const vars = { first_name: 'Alex', last_name: 'Example', email: a.to, brand: a.brand.name };
  const html = withFooter(merge(applyConditions(await expandRss(a.html), []), vars), { unsubscribeUrl: '#', address: a.brand.physical_address, brand: a.brand.name });
  const { error } = await resend().emails.send({
    from: `${a.brand.from_name} <${a.brand.from_email}>`, to: a.to,
    subject: `[Test] ${merge(a.subject, vars, false)}`, html, replyTo: a.brand.reply_to ?? undefined,
  });
  return error ? { ok: false, error: error.message } : { ok: true };
}

// Double opt-in: a plain transactional email with a one-click confirm link.
export async function sendConfirmation(brand: Brand, contact: Contact) {
  const url = `${appBase()}/confirm/${signConfirm(contact.id)}`;
  const kit = await kitForBrand(brand.id);
  const hello = contact.first_name ? `Hi ${esc(contact.first_name)},` : 'Hello,';
  const addr = brand.physical_address ? `<p style="margin:22px 0 0;font:12px/1.5 Arial,sans-serif;color:#888">${esc(brand.name)} · ${esc(brand.physical_address)}</p>` : '';
  const body = `<p style="margin:0 0 14px">${hello}</p><p style="margin:0 0 6px">Someone (hopefully you) asked to receive emails from <strong>${esc(brand.name)}</strong> at this address. Please confirm it was you and you will be on the list.</p>${button(kit, url, 'Confirm my subscription')}
<p style="margin:0 0 14px;font-size:14px;color:#555">Once confirmed, we will send you news and updates from ${esc(brand.name)}. You can unsubscribe at any time using the link in every email.</p>
<p style="margin:0;font-size:13px;color:#777">Button not working? Copy this link into your browser:<br><a href="${url}" style="color:#777;word-break:break-all">${url}</a></p>
<p style="margin:18px 0 0;padding-top:16px;border-top:1px solid #eee;font-size:13px;color:#777">If you did not ask for this, ignore this email: you will not be added to the list and we will not email you again.</p>${addr}`;
  const html = `<div style="background:#f4f4f5;padding:28px 12px">${emailCard(kit, { preheader: `Confirm your email address to join ${brand.name}.`, heading: 'Confirm your subscription', body })}</div>`;
  const r = await sendToContact({
    brand, contact, subject: `Please confirm your subscription to ${brand.name}`, html,
    kind: 'transactional', marketing: false, idempotencyKey: `confirm-${contact.id}-${Math.floor(Date.now() / 600000)}`,
  });
  if (r.ok) await admin().from('contacts').update({ confirmation_sent_at: new Date().toISOString() }).eq('id', contact.id);
  return r;
}
