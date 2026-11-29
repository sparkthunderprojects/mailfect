import { NextResponse } from 'next/server';
import { sessionClient } from '@/lib/supabase';
import { csvCell } from '@/lib/csv';

export async function GET(req: Request, props: { params: Promise<{ slug: string }> }) {
  const params = await props.params;
  const db = sessionClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return new NextResponse('Unauthorized', { status: 401 });
  const { data: brand } = await db.from('brands').select('id').eq('slug', params.slug).maybeSingle(); // RLS: members only
  if (!brand) return new NextResponse('Not found', { status: 404 });
  const status = new URL(req.url).searchParams.get('status');

  const lines = ['email,first_name,last_name,status,source,created_at'];
  for (let from = 0; ; from += 1000) {
    let q = db.from('contacts').select('email, first_name, last_name, status, source, created_at')
      .eq('brand_id', brand.id).order('created_at').range(from, from + 999);
    if (status) q = q.eq('status', status);
    const { data } = await q;
    if (!data?.length) break;
    for (const c of data) lines.push([c.email, c.first_name, c.last_name, c.status, c.source, c.created_at].map(csvCell).join(','));
    if (data.length < 1000) break;
  }
  return new NextResponse(lines.join('\n'), {
    headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${params.slug}-contacts.csv"` },
  });
}
