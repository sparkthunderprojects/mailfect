import { admin } from '@/lib/supabase';
import { verifyUnsubscribe } from '@/lib/tokens';
import { emit } from '@/lib/webhooks';

import { brandedPage, kitForContact, kitFrom, tick } from '@/lib/email-brand';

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
const invalid = () => brandedPage(kitFrom('Email', null), 'Link not valid', '<h1>Link not valid</h1><p>This unsubscribe link is not valid.</p>', 400);

export async function GET(_: Request, props: { params: Promise<{ token: string }> }) {
  const params = await props.params;
  const id = verifyUnsubscribe(params.token);
  if (!id) return invalid();
  const kit = await kitForContact(id);
  return brandedPage(kit, 'Unsubscribe', `<h1>Unsubscribe?</h1><p>You will stop receiving emails from ${kit.name}.</p><form method="post"><button>Yes, unsubscribe me</button></form><p class="muted" style="margin-top:22px">Changed your mind? Just close this page.</p>`);
}

export async function POST(_: Request, props: { params: Promise<{ token: string }> }) {
  const params = await props.params;
  const id = verifyUnsubscribe(params.token);
  if (!id) return invalid();
  const kit = await kitForContact(id);
  return (await unsubscribe(params.token))
    ? brandedPage(kit, "You're unsubscribed", `${tick}<h1>You're unsubscribed</h1><p>You won't receive any more emails from ${kit.name}.</p><p class="muted">Sorry to see you go.</p>`)
    : brandedPage(kit, 'Something went wrong', '<h1>Something went wrong</h1><p>Please try again in a moment.</p>', 500);
}
