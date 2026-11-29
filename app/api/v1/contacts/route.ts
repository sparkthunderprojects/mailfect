import { NextResponse } from 'next/server';
import { admin } from '@/lib/supabase';
import { brandFromRequest } from '@/lib/apikey';
import { upsertSubscriber } from '@/lib/subscribe';

// POST /api/v1/contacts  { "email": "a@b.com", "first_name": "Ada", "last_name": "L", "tags": ["vip"], "list_id": "<uuid>" }
// For Zapier / Make / n8n or your own code. Only send people who have agreed to hear from you.
export async function POST(req: Request) {
  const brand = await brandFromRequest(req).catch(() => null);
  if (!brand) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const b = await req.json().catch(() => null);
  if (!b || typeof b.email !== 'string') return NextResponse.json({ error: 'email is required' }, { status: 400 });
  const db = admin();
  let listId: string | null = null;
  if (typeof b.list_id === 'string') { const { data } = await db.from('lists').select('id').eq('id', b.list_id).eq('brand_id', brand.id).maybeSingle(); listId = data?.id ?? null; }
  const r = await upsertSubscriber(db, brand.id, {
    email: b.email, first_name: typeof b.first_name === 'string' ? b.first_name : null, last_name: typeof b.last_name === 'string' ? b.last_name : null,
    source: typeof b.source === 'string' ? b.source : 'api', tags: Array.isArray(b.tags) ? b.tags.filter((t: unknown): t is string => typeof t === 'string').slice(0, 20) : [], list_id: listId,
  });
  return NextResponse.json(r, { status: r.ok ? 200 : 400 });
}
