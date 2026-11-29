import { admin } from '@/lib/supabase';
import { verifyConfirm } from '@/lib/tokens';
import { enrollContact } from '@/lib/journeys';

const page = (msg: string) => new Response(
  `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Confirm</title><body style="font:16px Arial,sans-serif;max-width:480px;margin:15vh auto;padding:0 20px;text-align:center">${msg}</body>`,
  { headers: { 'content-type': 'text/html; charset=utf-8' } });

// GET only shows a button (link scanners prefetch GETs); POST confirms.
export async function GET(_: Request, props: { params: Promise<{ token: string }> }) {
  const params = await props.params;
  if (!verifyConfirm(params.token)) return page('<h2>Link not valid</h2>');
  return page('<h2>Confirm your subscription</h2><p>One click and you are on the list.</p><form method="post"><button style="padding:10px 20px;font-size:16px;cursor:pointer">Yes, subscribe me</button></form>');
}
export async function POST(req: Request, props: { params: Promise<{ token: string }> }) {
  const params = await props.params;
  const id = verifyConfirm(params.token);
  if (!id) return page('<h2>Link not valid</h2>');
  const db = admin();
  const { data: done, error } = await db.from('contacts')
    .update({ status: 'subscribed', consented_at: new Date().toISOString(), confirmed_ip: (req.headers.get('cf-connecting-ip') ?? req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim().slice(0, 64) || null, confirmed_user_agent: (req.headers.get('user-agent') ?? '').slice(0, 300) || null }).eq('id', id).eq('status', 'pending').select('brand_id').maybeSingle();
  if (done) await enrollContact(db, done.brand_id, id, { type: 'signup' }); // a double opt-in contact joins sign-up journeys once confirmed
  return page(error ? '<h2>Something went wrong</h2>' : "<h2>You're subscribed</h2><p>Thank you for confirming.</p>");
}
