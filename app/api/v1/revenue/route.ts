import { NextResponse } from 'next/server';
import { admin } from '@/lib/supabase';
import { brandFromRequest } from '@/lib/apikey';
import { recordRevenue } from '@/lib/revenue';

// POST /api/v1/revenue  { "email": "a@b.com", "amount": 49.99, "currency": "GBP", "order_id": "1001" }
// Credits the sale to the campaign the customer last clicked (within 30 days). order_id makes retries safe.
export async function POST(req: Request) {
  const brand = await brandFromRequest(req).catch(() => null);
  if (!brand) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const b = await req.json().catch(() => null);
  const r = await recordRevenue(admin(), brand.id, { email: String(b?.email ?? ''), amount: Number(b?.amount), currency: b?.currency, order_ref: b?.order_id ?? null, occurred_at: b?.occurred_at });
  return NextResponse.json(r, { status: r.ok ? 200 : 400 });
}
