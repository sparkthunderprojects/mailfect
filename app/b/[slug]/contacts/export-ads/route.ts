import { NextResponse } from 'next/server';
import { createHash } from 'crypto';
import { sessionClient } from '@/lib/supabase';

// Meta Custom Audiences and Google Customer Match both accept SHA-256 of the trimmed, lowercased email.
export async function GET(_: Request, props: { params: Promise<{ slug: string }> }) {
  const params = await props.params;
  const db = sessionClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return new NextResponse('Unauthorized', { status: 401 });
  const { data: brand } = await db.from('brands').select('id').eq('slug', params.slug).maybeSingle();
  if (!brand) return new NextResponse('Not found', { status: 404 });
  const lines = ['email'];
  for (let from = 0; ; from += 1000) {
    const { data } = await db.from('contacts').select('email').eq('brand_id', brand.id).eq('status', 'subscribed').order('created_at').range(from, from + 999);
    if (!data?.length) break;
    for (const c of data) lines.push(createHash('sha256').update(c.email.trim().toLowerCase()).digest('hex'));
    if (data.length < 1000) break;
  }
  return new NextResponse(lines.join('\n'), { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${params.slug}-audience-hashed.csv"` } });
}
