import { NextResponse } from 'next/server';
import { admin } from '@/lib/supabase';
import { brandFromRequest } from '@/lib/apikey';
import { sendToContact, sendConfirmation, type Brand, type Contact } from '@/lib/send';
import { enrollContact } from '@/lib/journeys';
import { emit } from '@/lib/webhooks';

// Other apps (Knightverge, Miss Petty, ...) call this when something happens:
//   POST /api/v1/events
//   Authorization: Bearer mfk_...
//   { "event": "user.signed_up", "email": "a@b.com", "first_name": "Ada",
//     "event_id": "<unique id, e.g. auth user id>", "data": { ... } }
// Sparkcampaign upserts the contact, then runs every enabled automation for that
// event (e.g. send the welcome template). event_id makes retries safe.
export async function POST(req: Request) {
  let brand;
  try {
    brand = await brandFromRequest(req);
  } catch (e) {
    // Almost always a missing setting; the message names the setting, never a value.
    return NextResponse.json({ error: 'server_misconfigured', detail: (e as Error).message }, { status: 500 });
  }
  if (!brand) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const body = await req.json().catch(() => null);
  const event = typeof body?.event === 'string' ? body.event : '';
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  if (!event || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    return NextResponse.json({ error: 'event and a valid email are required' }, { status: 400 });
  }
  const eventId = typeof body.event_id === 'string' && body.event_id ? body.event_id : null;
  const data = (body.data && typeof body.data === 'object' ? body.data : {}) as Record<string, unknown>;

  const db = admin();

  // Keep an existing contact's status (never re-subscribe someone who opted out).
  const { data: existing } = await db
    .from('contacts').select('*').eq('brand_id', brand.id).eq('email', email).maybeSingle();
  let contact = existing as Contact | null;
  let needsConfirm = false;
  let createdNow = false;
  // A site account (user.*) is not a newsletter signup: keep the address for transactional
  // email only. Joining the list is a separate, explicit choice (a form with double opt-in).
  const accountOnly = event.startsWith('user.');
  if (!contact) {
    createdNow = true;
    const { data: bset } = await db.from('brands').select('double_opt_in').eq('id', brand.id).single();
    needsConfirm = !accountOnly && !!bset?.double_opt_in;
    const { data: created, error } = await db
      .from('contacts')
      .insert({
        brand_id: brand.id, email, status: accountOnly ? 'account' : needsConfirm ? 'pending' : 'subscribed',
        first_name: typeof body.first_name === 'string' ? body.first_name : null,
        last_name: typeof body.last_name === 'string' ? body.last_name : null,
        source: typeof body.source === 'string' ? body.source : event,
        attributes: data,
      })
      .select('*').single();
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    contact = created as Contact;
    if (needsConfirm) {
      const { data: full } = await db.from('brands').select('id, name, from_name, from_email, reply_to, physical_address').eq('id', brand.id).single();
      if (full) await sendConfirmation(full as Brand, contact);
    }
  }

  let journeysJoined = 0;
  if (contact.status !== 'pending' && contact.status !== 'account') {
    if (createdNow) { journeysJoined += await enrollContact(db, brand.id, contact.id, { type: 'signup' }); await emit(brand.id, 'contact.subscribed', { email, contact_id: contact.id, source: event }); }
    journeysJoined += await enrollContact(db, brand.id, contact.id, { type: 'event', value: event });
  }

  const { data: autos } = await db
    .from('automations')
    .select('id, template_id, add_to_list_id, templates(subject, html, kind)')
    .eq('brand_id', brand.id).eq('trigger_event', event).eq('enabled', true);

  const results: Array<{ automation: string; ok: boolean; error?: string }> = [];
  for (const a of autos ?? []) {
    if (a.add_to_list_id) {
      await db.from('list_contacts').upsert({ list_id: a.add_to_list_id, contact_id: contact.id });
    }
    const tpl = (Array.isArray(a.templates) ? a.templates[0] : a.templates) as
      { subject: string; html: string; kind: string } | null;
    if (!tpl) continue;
    const r = await sendToContact({
      brand, contact, subject: tpl.subject, html: tpl.html, kind: 'automation',
      automationId: a.id, data, marketing: tpl.kind === 'marketing',
      idempotencyKey: eventId ? `auto-${a.id}-${eventId}` : undefined,
    });
    results.push({ automation: a.id, ok: r.ok, error: r.error });
  }

  return NextResponse.json({ contact_id: contact.id, automations: results, journeys_joined: journeysJoined });
}
