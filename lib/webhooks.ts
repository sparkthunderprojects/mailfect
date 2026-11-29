import { createHmac, randomBytes } from 'crypto';
import { admin } from './supabase';

export const EVENTS = [
  'contact.subscribed', 'contact.unsubscribed',
  'email.delivered', 'email.opened', 'email.clicked', 'email.bounced', 'email.complained',
  'campaign.sent', 'order.recorded', 'webhook.test',
] as const;

export const newSecret = (p = 'whsec_') => p + randomBytes(24).toString('base64url');

// Only public https URLs: blocks localhost, private ranges and credentials in the URL (SSRF guard).
export function safeWebhookUrl(raw: string): string | null {
  let u: URL;
  try { u = new URL(raw.trim()); } catch { return null; }
  if (u.protocol !== 'https:' || u.username || u.password) return null;
  const h = u.hostname.toLowerCase();
  if (h === 'localhost' || h.endsWith('.localhost') || h.endsWith('.local') || h.endsWith('.internal') || !h.includes('.') && !h.includes(':')) return null;
  if (/^\[?[0-9a-f:]+\]?$/i.test(h) && h.includes(':')) return null; // IPv6 literals
  const m = h.match(/^(\d+)\.(\d+)\.(\d+)\.(\d+)$/);
  if (m) {
    const [a, b] = [Number(m[1]), Number(m[2])];
    if (a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || a >= 224) return null;
  }
  return u.toString();
}

export function sign(secret: string, ts: string, body: string) {
  return 'sha256=' + createHmac('sha256', secret).update(`${ts}.${body}`).digest('hex');
}

async function post(ep: { id: string; brand_id: string; url: string; secret: string }, event: string, data: unknown) {
  const body = JSON.stringify({ event, created_at: new Date().toISOString(), data });
  const ts = String(Math.floor(Date.now() / 1000));
  let status: number | null = null, error: string | null = null;
  try {
    const res = await fetch(ep.url, {
      method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(5000),
      headers: { 'content-type': 'application/json', 'user-agent': 'Sparkcampaign-Webhooks/1.0', 'x-sparkcampaign-event': event, 'x-sparkcampaign-timestamp': ts, 'x-sparkcampaign-signature': sign(ep.secret, ts, body) },
      body,
    });
    status = res.status;
    if (res.status >= 300) error = `HTTP ${res.status}`;
  } catch (e) { error = (e as Error).message.slice(0, 200); }
  await admin().from('webhook_deliveries').insert({ endpoint_id: ep.id, brand_id: ep.brand_id, event, payload: JSON.parse(body), status, error });
  return { status, error };
}

// Sends an event to every active endpoint subscribed to it. Never throws: a broken webhook must not break a send.
export async function emit(brandId: string, event: (typeof EVENTS)[number], data: unknown) {
  try {
    const { data: eps } = await admin().from('webhook_endpoints').select('id, brand_id, url, secret, events').eq('brand_id', brandId).eq('active', true);
    const mine = (eps ?? []).filter((e) => !e.events?.length || e.events.includes(event));
    await Promise.all(mine.map((e) => post(e, event, data)));
  } catch { /* swallow */ }
}

export const pingEndpoint = (ep: { id: string; brand_id: string; url: string; secret: string }) => post(ep, 'webhook.test', { message: 'Hello from Sparkcampaign' });
