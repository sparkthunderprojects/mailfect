import { getCloudflareContext } from '@opennextjs/cloudflare';

// Cloudflare Email Service, used for transactional mail only (signup confirmations,
// sends by template name). Marketing (campaigns, automations) stays on Resend.
// The Worker needs a `send_email` binding named EMAIL (see wrangler.jsonc), and each
// brand's sending domain must be onboarded under Email Service > Email Sending.
type Binding = {
  send(m: { from: string; to: string; subject: string; html: string; text: string; replyTo?: string }): Promise<{ messageId?: string }>;
};

function binding(): Binding | null {
  try { return (getCloudflareContext().env as { EMAIL?: Binding }).EMAIL ?? null; } catch { return null; }
}

export const cloudflareEmailReady = () => binding() !== null;

export async function sendViaCloudflare(m: { from: string; to: string; subject: string; html: string; text: string; replyTo?: string }): Promise<{ ok: true; id?: string } | { ok: false; error: string }> {
  const b = binding();
  if (!b) return { ok: false, error: 'Cloudflare email is not connected to this Worker' };
  try {
    const r = await b.send({ from: m.from, to: m.to, subject: m.subject, html: m.html, text: m.text, ...(m.replyTo ? { replyTo: m.replyTo } : {}) });
    return { ok: true, id: r?.messageId };
  } catch (e) {
    const code = (e as { code?: string })?.code;
    return { ok: false, error: `Cloudflare email said ${code ? `${code}: ` : ''}${e instanceof Error ? e.message.slice(0, 200) : 'failed'}` };
  }
}
