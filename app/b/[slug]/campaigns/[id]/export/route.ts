import { NextResponse } from 'next/server';
import { sessionClient } from '@/lib/supabase';
import { csvCell } from '@/lib/csv';

// One row per recipient: delivery status plus opens and clicks.
export async function GET(_req: Request, props: { params: Promise<{ slug: string; id: string }> }) {
  const params = await props.params;
  const db = sessionClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return new NextResponse('Unauthorized', { status: 401 });
  const { data: brand } = await db.from('brands').select('id').eq('slug', params.slug).maybeSingle();
  if (!brand) return new NextResponse('Not found', { status: 404 });
  const { data: camp } = await db.from('campaigns').select('id').eq('id', params.id).eq('brand_id', brand.id).maybeSingle();
  if (!camp) return new NextResponse('Not found', { status: 404 });

  const lines = ['email,status,opens,clicks,sent_at'];
  for (let from = 0; ; from += 500) {
    const { data: msgs } = await db.from('messages').select('id, to_email, status, created_at').eq('campaign_id', camp.id).order('created_at').range(from, from + 499);
    if (!msgs?.length) break;
    const counts = new Map<string, { o: number; c: number }>();
    const ids = msgs.map((m) => m.id);
    for (let i = 0; i < ids.length; i += 100) {
      const { data: ev } = await db.from('message_events').select('message_id, type').in('message_id', ids.slice(i, i + 100)).in('type', ['email.opened', 'email.clicked']).limit(10000);
      for (const e of ev ?? []) { const c = counts.get(e.message_id) ?? { o: 0, c: 0 }; if (e.type === 'email.opened') c.o++; else c.c++; counts.set(e.message_id, c); }
    }
    for (const m of msgs) { const c = counts.get(m.id) ?? { o: 0, c: 0 }; lines.push([m.to_email, m.status, c.o, c.c, m.created_at].map(csvCell).join(',')); }
    if (msgs.length < 500) break;
  }
  return new NextResponse(lines.join('\n'), { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${params.slug}-campaign-recipients.csv"` } });
}
