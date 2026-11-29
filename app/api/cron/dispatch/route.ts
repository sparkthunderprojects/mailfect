import { timingSafeEqual } from 'crypto';
import { NextResponse } from 'next/server';
import { admin } from '@/lib/supabase';
import { runCampaign, decideWinner } from '@/lib/campaign-send';
import { runJourneys } from '@/lib/journeys';

// Called every minute by a Supabase pg_cron job. The shared secret lives in a table only the
// service role can read, so nothing extra needs configuring on the host.
export async function POST(req: Request) {
  const db = admin();
  const { data } = await db.from('mailfect_cron').select('value').eq('key', 'secret').maybeSingle();
  const given = (req.headers.get('authorization') ?? '').replace(/^Bearer /, '');
  const a = Buffer.from(given), b = Buffer.from(data?.value ?? '');
  if (!data?.value || a.length !== b.length || !timingSafeEqual(a, b)) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const now = new Date().toISOString();
  const [{ data: due }, { data: decide }] = await Promise.all([
    db.from('campaigns').select('id').eq('status', 'scheduled').lte('scheduled_at', now).limit(5),
    db.from('campaigns').select('id').eq('status', 'testing').lte('ab_decide_at', now).limit(5),
  ]);
  for (const c of due ?? []) await runCampaign(db, c.id);
  for (const c of decide ?? []) await decideWinner(db, c.id);
  const journeys = await runJourneys(db);
  return NextResponse.json({ sent_scheduled: due?.length ?? 0, ab_decided: decide?.length ?? 0, journeys });
}
