import { NextResponse } from 'next/server';
import { sessionClient } from '@/lib/supabase';
import { csvCell } from '@/lib/csv';

const F = ['address_line1', 'address_line2', 'city', 'region', 'postcode', 'country'];
export async function GET(_: Request, props: { params: Promise<{ slug: string }> }) {
  const params = await props.params;
  const db = sessionClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return new NextResponse('Unauthorized', { status: 401 });
  const { data: brand } = await db.from('brands').select('id').eq('slug', params.slug).maybeSingle();
  if (!brand) return new NextResponse('Not found', { status: 404 });
  const lines = [['name', ...F].join(',')];
  for (let from = 0; ; from += 1000) {
    const { data } = await db.from('contacts').select('first_name, last_name, attributes').eq('brand_id', brand.id).eq('status', 'subscribed').order('created_at').range(from, from + 999);
    if (!data?.length) break;
    for (const c of data) {
      const a = (c.attributes ?? {}) as Record<string, string>;
      if (!a['address_line1'] || !a['postcode']) continue;
      lines.push([[c.first_name, c.last_name].filter(Boolean).join(' '), ...F.map((k) => a[k] ?? '')].map(csvCell).join(','));
    }
    if (data.length < 1000) break;
  }
  return new NextResponse(lines.join('\n'), { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${params.slug}-mailing-labels.csv"` } });
}
