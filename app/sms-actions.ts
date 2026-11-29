'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { admin } from '@/lib/supabase';
import { requireMember } from '@/lib/auth';
import { merge } from '@/lib/render';
import { normalisePhone, sendSms, smsConfigured, withOptOut } from '@/lib/sms';

const back = (slug: string, q = '') => `/b/${slug}/sms${q}`;
const err = (slug: string, m: string) => redirect(back(slug, `?err=${encodeURIComponent(m)}`));
const MAX_PER_SEND = 500; // one send is processed inside a single request

export async function sendSmsCampaign(brandId: string, slug: string, form: FormData) {
  const user = await requireMember(brandId, { audit: 'sms.send' });
  if (!smsConfigured()) err(slug, 'Twilio is not connected yet. See Connect services.');
  const name = String(form.get('name') ?? '').trim().slice(0, 80) || 'SMS';
  const body = String(form.get('body') ?? '').trim();
  const media = String(form.get('media_url') ?? '').trim();
  if (!body || body.length > 480) err(slug, 'The message must be 1–480 characters.');
  if (media && !/^https:\/\//i.test(media)) err(slug, 'The picture link must start with https://');
  const test = normalisePhone(String(form.get('test_phone') ?? ''));
  const db = admin();
  const { data: brand } = await db.from('brands').select('name').eq('id', brandId).single();
  const text = (c: { first_name?: string | null }) => withOptOut(merge(body, { first_name: c.first_name ?? '', brand: brand?.name ?? '' }, false));

  if (form.get('mode') === 'test') {
    if (!test) err(slug, 'Enter your mobile in international format, e.g. +447700900123.');
    const r = await sendSms(test!, '[Test] ' + text({ first_name: 'Alex' }), media || null);
    redirect(back(slug, r.ok ? '?test=ok' : `?err=${encodeURIComponent(r.error ?? 'failed')}`));
  }

  const { data: people } = await db.from('contacts').select('id, phone, first_name').eq('brand_id', brandId).eq('status', 'subscribed').eq('sms_consent', true).not('phone', 'is', null).limit(MAX_PER_SEND + 1);
  if (!people?.length) err(slug, 'No contacts have a phone number and SMS consent yet.');
  if (people!.length > MAX_PER_SEND) err(slug, `Over ${MAX_PER_SEND} recipients: send to a smaller audience for now.`);
  const { data: camp } = await db.from('sms_campaigns').insert({ brand_id: brandId, name, body, media_url: media || null, recipient_count: people!.length, created_by: user.id }).select('id').single();
  let sent = 0, failed = 0;
  for (let i = 0; i < people!.length; i += 10) {
    await Promise.all(people!.slice(i, i + 10).map(async (p) => {
      const r = await sendSms(p.phone!, text(p), media || null);
      r.ok ? sent++ : failed++;
      await db.from('sms_messages').insert({ sms_campaign_id: camp!.id, brand_id: brandId, contact_id: p.id, to_phone: p.phone!, status: r.ok ? 'sent' : 'failed', provider_id: r.id ?? null, error: r.error ?? null });
    }));
  }
  await db.from('sms_campaigns').update({ sent_count: sent, failed_count: failed }).eq('id', camp!.id);
  revalidatePath(back(slug));
  redirect(back(slug, `?sent=${sent}&failed=${failed}`));
}
