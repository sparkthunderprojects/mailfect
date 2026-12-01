import { admin } from '@/lib/supabase';
import { verifyConfirm } from '@/lib/tokens';
import { enrollContact } from '@/lib/journeys';
import { emit } from '@/lib/webhooks';
import { brandedPage, kitForContact, kitFrom, tick } from '@/lib/email-brand';

const invalid = () => brandedPage(kitFrom('Email', null), 'Link not valid', '<h1>Link not valid</h1><p>This confirmation link is not valid. Please sign up again to get a new one.</p>', 400);

// GET only shows a button (link scanners prefetch GETs); POST confirms.
export async function GET(_: Request, props: { params: Promise<{ token: string }> }) {
  const params = await props.params;
  const id = verifyConfirm(params.token);
  if (!id) return invalid();
  const kit = await kitForContact(id);
  return brandedPage(kit, 'Confirm your subscription', `<h1>One last step</h1><p class="lead">You're almost inside ${kit.name}. Confirm your email address to join the universe.</p>
<form method="post"><button>Yes, subscribe me</button></form><p class="muted" style="margin-top:22px">If this wasn't you, just close this page and nothing will happen. You can unsubscribe at any time.</p>`);
}
export async function POST(req: Request, props: { params: Promise<{ token: string }> }) {
  const params = await props.params;
  const id = verifyConfirm(params.token);
  if (!id) return invalid();
  const kit = await kitForContact(id);
  const db = admin();
  const { data: done, error } = await db.from('contacts')
    .update({ status: 'subscribed', consented_at: new Date().toISOString(), confirmed_ip: (req.headers.get('cf-connecting-ip') ?? req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim().slice(0, 64) || null, confirmed_user_agent: (req.headers.get('user-agent') ?? '').slice(0, 300) || null })
    .eq('id', id).eq('status', 'pending').select('brand_id, email').maybeSingle();
  if (done) {
    await enrollContact(db, done.brand_id, id, { type: 'signup' }); // a double opt-in contact joins sign-up journeys once confirmed
    // Tell the brand's webhooks the subscription is now confirmed (the form path only emits this for single opt-in brands).
    await emit(done.brand_id, 'contact.subscribed', { email: done.email, contact_id: id, source: 'double_opt_in_confirmed' });
  }
  if (error) return brandedPage(kit, 'Something went wrong', '<h1>Something went wrong</h1><p>Please try the link again in a moment.</p>', 500);
  if (done) return brandedPage(kit, "You're subscribed", `${tick}<h1>Welcome to ${kit.name}</h1><p class="lead">You're in. You've just stepped into a universe of heroes, villains and legends, and we're glad you're here.</p>
<ul class="steps"><li><b>1</b><span>Your subscription is confirmed. Thank you!</span></li><li><b>2</b><span>A welcome email is on its way to your inbox.</span></li><li><b>3</b><span>Then watch for news of new characters, comics and worlds.</span></li></ul>
${kit.site ? `<a class="btn" href="${kit.site}">Enter ${kit.name}</a>` : ''}<p class="muted" style="margin-top:20px">You can unsubscribe at any time using the link at the bottom of every email.</p>`, 200, true);
  // Nothing changed: already confirmed, unsubscribed since, or the sign-up was removed.
  const { data: c } = await db.from('contacts').select('status').eq('id', id).maybeSingle();
  if (c?.status === 'subscribed') return brandedPage(kit, 'Already confirmed', `${tick}<h1>Already confirmed</h1><p>You are already subscribed to ${kit.name}. There is nothing more to do.</p>`);
  return brandedPage(kit, 'Link expired', '<h1>Link expired</h1><p>This confirmation link can no longer be used. Please sign up again to get a new one.</p>', 410);
}
