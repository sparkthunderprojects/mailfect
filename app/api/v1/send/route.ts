import { NextResponse } from 'next/server';
import { admin } from '@/lib/supabase';
import { brandFromRequest } from '@/lib/apikey';
import { sendToContact, type Contact } from '@/lib/send';

// Transactional send by template name (order confirmation, password notice, ...):
//   POST /api/v1/send  { "template": "Order confirmation", "to": "a@b.com", "data": {...}, "idempotency_key": "order-123" }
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
  const to = typeof body?.to === 'string' ? body.to.trim().toLowerCase() : '';
  const name = typeof body?.template === 'string' ? body.template : '';
  if (!name || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(to)) {
    return NextResponse.json({ error: 'template and a valid "to" are required' }, { status: 400 });
  }

  const db = admin();
  const { data: tpl } = await db
    .from('templates').select('subject, html, kind').eq('brand_id', brand.id).eq('name', name).maybeSingle();
  if (!tpl) return NextResponse.json({ error: 'template not found' }, { status: 404 });
  if (tpl.kind !== 'transactional') {
    return NextResponse.json({ error: 'only transactional templates can be sent through this endpoint' }, { status: 400 });
  }

  let { data: contact } = await db.from('contacts').select('*').eq('brand_id', brand.id).eq('email', to).maybeSingle();
  if (!contact) {
    const { data: created, error } = await db
      .from('contacts').insert({ brand_id: brand.id, email: to, source: 'transactional', status: 'unsubscribed' })
      .select('*').single();
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    contact = created;
  }

  const r = await sendToContact({
    brand, contact: contact as Contact, subject: tpl.subject, html: tpl.html, kind: 'transactional',
    data: (body.data ?? {}) as Record<string, unknown>, marketing: false,
    idempotencyKey: typeof body.idempotency_key === 'string' ? body.idempotency_key : undefined,
  });
  return NextResponse.json(r, { status: r.ok ? 200 : 502 });
}
