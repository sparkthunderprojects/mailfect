import { optionalEnv } from './env';

// Cloudflare Turnstile (free CAPTCHA). Inactive until TURNSTILE_SECRET_KEY is set, so forms keep
// working before the keys exist. Once the secret is set, every form submission must carry a token.
export const turnstileSiteKey = () => optionalEnv('TURNSTILE_SITE_KEY');
export const turnstileOn = () => !!optionalEnv('TURNSTILE_SECRET_KEY');

export async function verifyTurnstile(token: string | undefined, ip: string): Promise<boolean> {
  const secret = optionalEnv('TURNSTILE_SECRET_KEY');
  if (!secret) return true;
  if (!token || token.length > 2048) return false;
  try {
    const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ secret, response: token, ...(ip && ip !== 'unknown' ? { remoteip: ip } : {}) }),
    });
    const j = (await r.json()) as { success?: boolean };
    return !!j.success;
  } catch {
    return false; // fail closed: if the check cannot run, do not send email to unverified visitors
  }
}
