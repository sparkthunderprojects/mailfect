import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowRight, Send, Users } from 'lucide-react';
import { sessionClient } from '@/lib/supabase';
import { KpiTile } from '@/components/kpi-tile';
import { EngagementChart, type DayRow } from '@/components/engagement-chart';
import { Donut } from '@/components/donut';
import { fmt } from '@/lib/utils';
import { Onboarding } from '@/components/onboarding';

const tone: Record<string, string> = { delivered: 'text-success', sent: 'text-ink-2', bounced: 'text-danger', complained: 'text-danger', failed: 'text-danger', sending: 'text-warning', draft: 'text-ink-2' };

export default async function Dashboard(props: { params: Promise<{ slug: string }> }) {
  const params = await props.params;
  const db = sessionClient();
  const { data: brand } = await db.from('brands').select('id, name, from_name, from_email, physical_address').eq('slug', params.slug).maybeSingle();
  if (!brand) notFound();
  const b = brand.id;
  const since = new Date(Date.now() - 29 * 864e5);
  since.setUTCHours(0, 0, 0, 0);
  const sinceIso = since.toISOString();
  const count = async (q: any) => (await q).count ?? 0;
  const msgs = (status?: string) => {
    let q = db.from('messages').select('id', { count: 'exact', head: true }).eq('brand_id', b).gte('created_at', sinceIso);
    if (status) q = q.eq('status', status);
    return count(q);
  };

  const [subscribed, total, unsub, sent30, delivered30, bounced30, complained30, failed30, campaigns, recent, daily, stats] = await Promise.all([
    count(db.from('contacts').select('id', { count: 'exact', head: true }).eq('brand_id', b).eq('status', 'subscribed')),
    count(db.from('contacts').select('id', { count: 'exact', head: true }).eq('brand_id', b)),
    count(db.from('contacts').select('id', { count: 'exact', head: true }).eq('brand_id', b).eq('status', 'unsubscribed')),
    msgs(), msgs('delivered'), msgs('bounced'), msgs('complained'), msgs('failed'),
    db.from('campaigns').select('id, name, status, recipient_count, sent_at').eq('brand_id', b).order('created_at', { ascending: false }).limit(5),
    db.from('messages').select('to_email, subject, kind, status, error, created_at').eq('brand_id', b).order('created_at', { ascending: false }).limit(8),
    db.rpc('brand_daily', { p_brand: b, p_since: sinceIso }),
    db.rpc('brand_stats', { p_brand: b, p_since: sinceIso }),
  ]);
  const series: DayRow[] = ((daily.data as any[]) ?? []).map((r) => ({ day: String(r.day), sent: Number(r.sent), delivered: Number(r.delivered), opened: Number(r.opened), clicked: Number(r.clicked) }));
  const e = (stats.data as any[])?.[0] ?? { delivered: 0, opened: 0, clicked: 0 };
  const dl = Number(e.delivered);
  const rate = (n: number) => (dl ? `${((Number(n) / dl) * 100).toFixed(1)}%` : '—');
  const pct = (n: number) => (sent30 ? `${((n / sent30) * 100).toFixed(1)}%` : '—');
  const spark = (k: keyof DayRow) => series.map((s) => Number(s[k]));

  return (
    <div className="space-y-5">
      <Onboarding db={db} brand={brand} slug={params.slug} />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1>{brand.name}</h1>
          <p className="mt-0.5 text-[13px] text-ink-2">Performance for the last 30 days · sending as {brand.from_name || brand.name} &lt;{brand.from_email}&gt;</p>
        </div>
        <div className="flex gap-2">
          <Link href={`/b/${params.slug}/contacts`} className="inline-flex h-9 items-center gap-2 rounded-md border border-line-strong bg-surface px-3 text-[13px] font-medium !text-ink-1 hover:bg-surface-2"><Users size={15} /> Add contacts</Link>
          <Link href={`/b/${params.slug}/campaigns`} className="inline-flex h-9 items-center gap-2 rounded-md bg-brand px-3 text-[13px] font-medium !text-white hover:bg-brand-strong"><Send size={15} /> New campaign</Link>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiTile index={0} label="Subscribers" value={fmt(subscribed)} sub={`${fmt(total)} total · ${fmt(unsub)} unsubscribed`} />
        <KpiTile index={1} label="Emails sent" value={fmt(sent30)} sub={`${pct(delivered30)} delivered`} spark={spark('sent')} />
        <KpiTile index={2} label="Open rate" value={rate(e.opened)} sub="Estimate — Apple Mail inflates opens" spark={spark('opened')} tone="success" />
        <KpiTile index={3} label="Click rate" value={rate(e.clicked)} sub={`${pct(bounced30)} bounced · ${pct(complained30)} spam`} spark={spark('clicked')} tone="warning" />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <div className="v-card p-5 xl:col-span-2">
          <div className="mb-3 flex items-center justify-between"><h2 className="!m-0">Engagement</h2><Link href={`/b/${params.slug}/analytics`} className="flex items-center gap-1 text-[12px] font-medium">Full analytics <ArrowRight size={13} /></Link></div>
          <EngagementChart data={series} />
        </div>
        <div className="v-card p-5">
          <h2 className="!mt-0">Delivery health</h2>
          <Donut data={[
            { name: 'Delivered', value: delivered30, color: 'var(--success)' },
            { name: 'Bounced', value: bounced30, color: 'var(--warning)' },
            { name: 'Spam complaints', value: complained30, color: 'var(--danger)' },
            { name: 'Failed', value: failed30, color: 'var(--text-3)' },
          ]} />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <div className="v-card p-5">
          <div className="mb-2 flex items-center justify-between"><h2 className="!m-0">Recent campaigns</h2><Link href={`/b/${params.slug}/campaigns`} className="text-[12px] font-medium">View all</Link></div>
          {(campaigns.data ?? []).map((c) => (
            <Link key={c.id} href={`/b/${params.slug}/campaigns/${c.id}`} className="flex items-center justify-between gap-3 border-b border-line py-3 !text-ink-1 last:border-0 hover:!text-brand">
              <span className="truncate text-[13px] font-medium">{c.name}</span><span className="pill shrink-0">{c.status} · {c.recipient_count}</span>
            </Link>
          ))}
          {!campaigns.data?.length && <p className="py-6 text-center text-[13px] text-ink-2">No campaigns yet.</p>}
        </div>
        <div className="v-card overflow-hidden xl:col-span-2">
          <div className="p-5 pb-2"><h2 className="!m-0">Recent messages</h2></div>
          <div className="overflow-x-auto">
            <table>
              <thead><tr><th>To</th><th>Subject</th><th>Type</th><th>Status</th></tr></thead>
              <tbody>{(recent.data ?? []).map((m, i) => (
                <tr key={i}><td className="max-w-[200px] truncate">{m.to_email}</td><td className="max-w-[240px] truncate">{m.subject}</td><td><span className="pill">{m.kind}</span></td>
                  <td><span className={`text-[12px] font-medium ${tone[m.status] ?? 'text-ink-2'}`}>● {m.status}</span>{m.error && <span className="err"> {m.error}</span>}</td></tr>
              ))}</tbody>
            </table>
          </div>
          {!recent.data?.length && <p className="py-8 text-center text-[13px] text-ink-2">Nothing sent yet.</p>}
        </div>
      </div>
    </div>
  );
}
