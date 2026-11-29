import Link from 'next/link';
import { notFound } from 'next/navigation';
import { sessionClient } from '@/lib/supabase';
import { KpiTile } from '@/components/kpi-tile';
import { EngagementChart, type DayRow } from '@/components/engagement-chart';
import { fmt } from '@/lib/utils';

const RANGES = [7, 30, 90] as const;

export default async function Analytics(
  props: { params: Promise<{ slug: string }>; searchParams: Promise<{ days?: string }> }
) {
  const searchParams = await props.searchParams;
  const params = await props.params;
  const days = RANGES.includes(Number(searchParams.days) as any) ? Number(searchParams.days) : 30;
  const db = sessionClient();
  const { data: brand } = await db.from('brands').select('id, name').eq('slug', params.slug).maybeSingle();
  if (!brand) notFound();
  const since = new Date(Date.now() - (days - 1) * 864e5);
  since.setUTCHours(0, 0, 0, 0);
  const sinceIso = since.toISOString();
  const [daily, stats, camps] = await Promise.all([
    db.rpc('brand_daily', { p_brand: brand.id, p_since: sinceIso }),
    db.rpc('brand_stats', { p_brand: brand.id, p_since: sinceIso }),
    db.from('campaigns').select('id, name, sent_at, recipient_count').eq('brand_id', brand.id).not('sent_at', 'is', null).gte('sent_at', sinceIso).order('sent_at', { ascending: false }).limit(10),
  ]);
  const series: DayRow[] = ((daily.data as any[]) ?? []).map((r) => ({ day: String(r.day), sent: Number(r.sent), delivered: Number(r.delivered), opened: Number(r.opened), clicked: Number(r.clicked) }));
  const s = (stats.data as any[])?.[0] ?? { sent: 0, delivered: 0, opened: 0, clicked: 0, bounced: 0, complained: 0 };
  const n = (k: string) => Number(s[k] ?? 0);
  const of = (x: number, d: number) => (d ? `${((x / d) * 100).toFixed(1)}%` : '—');
  const cs = await Promise.all((camps.data ?? []).map(async (c) => {
    const { data } = await db.rpc('campaign_stats', { p_campaign: c.id });
    const r = (data as any[])?.[0] ?? {};
    return { ...c, delivered: Number(r.delivered ?? 0), opened: Number(r.opened ?? 0), clicked: Number(r.clicked ?? 0), bounced: Number(r.bounced ?? 0) };
  }));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h1>Analytics</h1><p className="mt-0.5 text-[13px] text-ink-2">How {brand.name}'s emails are performing.</p></div>
        <div className="flex rounded-md border border-line-strong bg-surface p-0.5">
          {RANGES.map((r) => (
            <Link key={r} href={`/b/${params.slug}/analytics?days=${r}`} className={`rounded-sm px-3 py-1.5 text-[12px] font-medium ${r === days ? 'bg-brand-soft !text-brand' : '!text-ink-2 hover:bg-surface-2'}`}>{r} days</Link>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiTile index={0} label="Sent" value={fmt(n('sent'))} spark={series.map((d) => d.sent)} />
        <KpiTile index={1} label="Delivered" value={of(n('delivered'), n('sent'))} sub={`${fmt(n('delivered'))} emails`} tone="success" />
        <KpiTile index={2} label="Opened" value={of(n('opened'), n('delivered'))} sub="Estimate (Apple Mail inflates opens)" spark={series.map((d) => d.opened)} tone="success" />
        <KpiTile index={3} label="Clicked" value={of(n('clicked'), n('delivered'))} sub={`Click-to-open ${of(n('clicked'), n('opened'))}`} spark={series.map((d) => d.clicked)} tone="warning" />
      </div>
      <div className="v-card p-5"><h2 className="!mt-0">Daily activity</h2><EngagementChart data={series} height={340} /></div>
      <div className="v-card overflow-hidden">
        <div className="p-5 pb-2"><h2 className="!m-0">Campaign performance</h2></div>
        <div className="overflow-x-auto"><table>
          <thead><tr><th>Campaign</th><th>Recipients</th><th>Delivered</th><th>Opened</th><th>Clicked</th><th>Bounced</th></tr></thead>
          <tbody>{cs.map((c) => (
            <tr key={c.id}><td><Link href={`/b/${params.slug}/campaigns/${c.id}`}>{c.name}</Link></td><td className="tnum">{c.recipient_count}</td>
              <td className="tnum">{of(c.delivered, c.recipient_count)}</td><td className="tnum">{of(c.opened, c.delivered)}</td><td className="tnum">{of(c.clicked, c.delivered)}</td><td className="tnum">{c.bounced}</td></tr>
          ))}</tbody>
        </table></div>
        {!cs.length && <p className="py-8 text-center text-[13px] text-ink-2">No campaigns sent in this period.</p>}
      </div>
    </div>
  );
}
