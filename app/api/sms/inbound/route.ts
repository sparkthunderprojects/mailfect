import { admin } from '@/lib/supabase';
import { optionalEnv } from '@/lib/env';
import { smsKeyword, validTwilioSignature, normalisePhone } from '@/lib/sms';

// Twilio -> Sparkcampaign: set this as the "A message comes in" webhook (HTTP POST) on your number or messaging service.
// STOP-style replies switch SMS off for that number everywhere; START switches it back on.
const xml = (m = '') => new Response(`<?xml version="1.0" encoding="UTF-8"?><Response>${m}</Response>`, { headers: { 'content-type': 'text/xml' } });

export async function POST(req: Request) {
  const token = optionalEnv('TWILIO_AUTH_TOKEN');
  if (!token) return new Response('not configured', { status: 503 });
  const params = Object.fromEntries([...(await req.formData()).entries()].map(([k, v]) => [k, String(v)]));
  const base = (optionalEnv('NEXT_PUBLIC_APP_URL') ?? new URL(req.url).origin).replace(/\/$/, '');
  if (!validTwilioSignature(token, `${base}/api/sms/inbound`, params, req.headers.get('x-twilio-signature'))) return new Response('bad signature', { status: 403 });
  const phone = normalisePhone(params['From'] ?? '');
  const kw = smsKeyword(params['Body'] ?? '');
  if (phone && kw) {
    await admin().from('contacts').update(kw === 'stop' ? { sms_consent: false } : { sms_consent: true, sms_consented_at: new Date().toISOString() }).eq('phone', phone);
  }
  return xml();
}
