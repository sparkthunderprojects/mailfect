import { NextResponse } from 'next/server';
import { sessionClient } from '@/lib/supabase';
import { csvCell } from '@/lib/csv';
import { campaignRows, cell, COLS, DEFAULT_COLS, type ColKey } from '@/lib/reports';

export async function GET(req: Request, props: { params: Promise<{ slug: string }> }) {
  const params = await props.params;
  const db = sessionClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return new NextResponse('Unauthorized', { status: 401 });
  const { data: brand } = await db.from('brands').select('id').eq('slug', params.slug).maybeSingle();
  if (!brand) return new NextResponse('Not found', { status: 404 });
  const u = new URL(req.url).searchParams;
  const cols = (u.get('cols') ?? '').split(',').filter((c): c is ColKey => c in COLS);
  const use = cols.length ? cols : DEFAULT_COLS;
  const days = Number(u.get('days')) || undefined;
  const ids = u.get('ids')?.split(',').filter(Boolean);
  const rows = await campaignRows(db, brand.id, { days, ids });
  const lines = [['Campaign', 'Subject', ...use.map((k) => COLS[k])].map(csvCell).join(',')];
  for (const r of rows) lines.push([r.name, r.subject, ...use.map((k) => cell(r, k))].map(csvCell).join(','));
  return new NextResponse(lines.join('\n'), { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${params.slug}-report.csv"` } });
}
