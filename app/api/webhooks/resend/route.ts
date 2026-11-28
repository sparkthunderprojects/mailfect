import { NextResponse } from 'next/server';
import { Webhook } from 'svix';
import { admin } from '@/lib/supabase';

// Resend -> Mailfect delivery events. Signature is verified with the
// webhook signing secret before anything is trusted.
export async function POST(req: Request) {
  const raw = await req.text();
  let evt: { type: string; data: { email_id?: string; to?: string[] } };
  try {
    evt = new Webhook(process.env['RESEND_WEBHOOK_SECRET']!).verify(raw, {
      'svix-id': req.headers.get('svix-id') ?? '',
      'svix-timestamp': req.headers.get('svix-timestamp') ?? '',
      'svix-signature': req.headers.get('svix-signature') ?? '',
    }) as typeof evt;
  } catch {
    return NextResponse.json({ error: 'bad signature' }, { status: 401 });
  }

  const db = admin();
  const resendId = evt.data.email_id;
  if (!resendId) return NextResponse.json({ ok: true });

  const { data: msg } = await db.from('messages').select('id, contact_id').eq('resend_id', resendId).maybeSingle();
  if (!msg) return NextResponse.json({ ok: true });

  const svixId = req.headers.get('svix-id') ?? null;
  // event_id is unique: a retried delivery of the same webhook is ignored, so nothing is double-counted.
  const { error: dup } = await db.from('message_events')
    .insert({ message_id: msg.id, resend_id: resendId, type: evt.type, payload: evt, event_id: svixId });
  if (dup?.code === '23505') return NextResponse.json({ ok: true, duplicate: true });

  const statusFor: Record<string, string> = {
    'email.delivered': 'delivered', 'email.bounced': 'bounced', 'email.complained': 'complained',
  };
  const s = statusFor[evt.type];
  if (s) await db.from('messages').update({ status: s }).eq('id', msg.id);

  // Hard bounces and spam complaints suppress the contact from all future mail.
  if ((s === 'bounced' || s === 'complained') && msg.contact_id) {
    await db.from('contacts').update({ status: s }).eq('id', msg.contact_id);
  }
  return NextResponse.json({ ok: true });
}
