import { createHmac, timingSafeEqual } from 'crypto';
import { optionalEnv } from './env';

export const smsConfigured = () => !!(optionalEnv('TWILIO_ACCOUNT_SID') && optionalEnv('TWILIO_AUTH_TOKEN') && (optionalEnv('TWILIO_FROM') || optionalEnv('TWILIO_MESSAGING_SERVICE_SID')));

// E.164: +, country code, 8-15 digits. Anything else is rejected rather than guessed at.
export function normalisePhone(raw: string): string | null {
  const s = raw.trim().replace(/[\s().-]/g, '');
  return /^\+[1-9]\d{7,14}$/.test(s) ? s : null;
}

const STOP = ['stop', 'stopall', 'unsubscribe', 'cancel', 'end', 'quit'];
const START = ['start', 'unstop', 'yes'];
export const smsKeyword = (body: string): 'stop' | 'start' | null => {
  const w = body.trim().toLowerCase();
  return STOP.includes(w) ? 'stop' : START.includes(w) ? 'start' : null;
};

// Every marketing text must tell people how to stop.
export const withOptOut = (body: string) => (/\bstop\b/i.test(body) ? body : `${body.trim()} Reply STOP to opt out`);

export async function sendSms(to: string, body: string, mediaUrl?: string | null): Promise<{ ok: boolean; id?: string; error?: string }> {
  const sid = optionalEnv('TWILIO_ACCOUNT_SID'), token = optionalEnv('TWILIO_AUTH_TOKEN');
  if (!sid || !token) return { ok: false, error: 'Twilio is not connected' };
  const p = new URLSearchParams({ To: to, Body: body });
  const svc = optionalEnv('TWILIO_MESSAGING_SERVICE_SID');
  if (svc) p.set('MessagingServiceSid', svc); else p.set('From', optionalEnv('TWILIO_FROM')!);
  if (mediaUrl) p.set('MediaUrl', mediaUrl);
  try {
    const r = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
      method: 'POST', headers: { authorization: 'Basic ' + btoa(`${sid}:${token}`), 'content-type': 'application/x-www-form-urlencoded' }, body: p, signal: AbortSignal.timeout(10000),
    });
    const j = (await r.json()) as { sid?: string; message?: string };
    return r.ok ? { ok: true, id: j.sid } : { ok: false, error: (j.message ?? `HTTP ${r.status}`).slice(0, 200) };
  } catch (e) { return { ok: false, error: (e as Error).message.slice(0, 200) }; }
}

// Twilio signs inbound webhooks: base64(HMAC-SHA1(authToken, url + each POST param name+value sorted by name)).
export function validTwilioSignature(authToken: string, url: string, params: Record<string, string>, header: string | null): boolean {
  if (!header) return false;
  const data = url + Object.keys(params).sort().map((k) => k + params[k]).join('');
  const want = createHmac('sha1', authToken).update(data).digest('base64');
  const a = Buffer.from(want), b = Buffer.from(header);
  return a.length === b.length && timingSafeEqual(a, b);
}
