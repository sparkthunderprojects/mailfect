import { createHmac, createHash, randomBytes, timingSafeEqual } from 'crypto';

const secret = () => {
  const s = process.env['UNSUBSCRIBE_SECRET'];
  if (!s || s.length < 32) throw new Error('UNSUBSCRIBE_SECRET must be set (32+ chars)');
  return s;
};

// Unsubscribe token = base64url(contactId).signature. No expiry: an old
// email must always be able to unsubscribe.
export function signUnsubscribe(contactId: string): string {
  const body = Buffer.from(contactId).toString('base64url');
  const sig = createHmac('sha256', secret()).update(body).digest('base64url');
  return `${body}.${sig}`;
}

export function verifyUnsubscribe(token: string): string | null {
  const [body, sig] = token.split('.');
  if (!body || !sig) return null;
  const expected = createHmac('sha256', secret()).update(body).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  return Buffer.from(body, 'base64url').toString();
}

export function hashKey(key: string): string {
  return createHash('sha256').update(key).digest('hex');
}

export function newApiKey(): { key: string; hash: string; prefix: string } {
  const key = `mfk_${randomBytes(24).toString('base64url')}`;
  return { key, hash: hashKey(key), prefix: key.slice(0, 8) };
}

// Double opt-in confirmation tokens: same secret, separate "c:" namespace so an
// unsubscribe link can never be used to confirm (or the other way round).
export function signConfirm(contactId: string): string {
  const body = Buffer.from(`c:${contactId}`).toString('base64url');
  return `${body}.${createHmac('sha256', secret()).update(body).digest('base64url')}`;
}
export function verifyConfirm(token: string): string | null {
  const [body, sig] = token.split('.');
  if (!body || !sig) return null;
  const expected = createHmac('sha256', secret()).update(body).digest('base64url');
  const a = Buffer.from(sig), b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  const v = Buffer.from(body, 'base64url').toString();
  return v.startsWith('c:') ? v.slice(2) : null;
}
