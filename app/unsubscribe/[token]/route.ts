import { admin } from '@/lib/supabase';
import { verifyUnsubscribe } from '@/lib/tokens';
import { emit } from '@/lib/webhooks';

const page = (msg: string) =>
  new Response(
    `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Unsubscribe</title><body style="font:16px Arial,sans-serif;max-width:480px;margin:15vh auto;padding:0 20px;text-align:center">${msg}</body>`,
    { headers: { 'content-type': 'text/html; charset=utf-8' } }
  );

async function unsubscribe(token: string) {
  const id = verifyUnsubscribe(token);
  if (!id) return false;
  const { data, error } = await admin()
    .from('contacts')
    .update({ status: 'unsubscribed', unsubscribed_at: new Date().toISOString() })
    .eq('id', id).select('brand_id, email').maybeSingle();
  if (data) await emit(data.brand_id, 'contact.unsubscribed', { email: data.email, contact_id: id });
  return !error;
}

// GET shows a confirm button (so email scanners that prefetch links don't
// unsubscribe people by accident). POST performs it, which also serves the
// RFC 8058 one-click List-Unsubscribe-Post header.
export async function GET(_: Request, props: { params: Promise<{ token: string }> }) {
  const params = await props.params;
  if (!verifyUnsubscribe(params.token)) return page('<h2>Link not valid</h2>');
  return page(`<h2>Unsubscribe?</h2><p>You'll stop receiving marketing emails from us.</p>
<form method="post"><button style="padding:10px 20px;font-size:16px;cursor:pointer">Yes, unsubscribe me</button></form>`);
}

export async function POST(_: Request, props: { params: Promise<{ token: string }> }) {
  const params = await props.params;
  return (await unsubscribe(params.token))
    ? page("<h2>You're unsubscribed</h2><p>You won't receive any more marketing emails.</p>")
    : page('<h2>Link not valid</h2>');
}
