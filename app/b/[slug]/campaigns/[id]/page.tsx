import Link from 'next/link';
import { notFound } from 'next/navigation';
import { sessionClient } from '@/lib/supabase';

const pct = (n: number, d: number) => (d ? `${((n / d) * 100).toFixed(1)}%` : '—');

export default async function CampaignReport({ params }: { params: { slug: string; id: string } }) {
  const db = sessionClient();
  const { data: brand } = await db.from('brands').select('id').eq('slug', params.slug).maybeSingle();
  if (!brand) notFound();
  const { data: c } = await db.from('campaigns').select('id, name, subject, status, sent_at, recipient_count').eq('id', params.id).eq('brand_id', brand.id).maybeSingle();
  if (!c) notFound();

  const { data: s } = await db.rpc('campaign_stats', { p_campaign: c.id });
  const st = (s as any[])?.[0] ?? { sent: 0, delivered: 0, opened: 0, clicked: 0, bounced: 0, complained: 0, total_opens: 0, total_clicks: 0 };
  const sent = Number(st.sent), delivered = Number(st.delivered);

  // Top clicked links, taken from the click events' payloads.
  const { data: msgs } = await db.from('messages').select('id').eq('campaign_id', c.id).limit(5000);
  const ids = (msgs ?? []).map((m) => m.id);
  const links = new Map<string, number>();
  const recent: { to: string; type: string; at: string }[] = [];
  if (ids.length) {
    const { data: evs } = await db.from('message_events')
      .select('type, payload, created_at, messages(to_email)')
      .in('message_id', ids.slice(0, 1000)).in('type', ['email.clicked', 'email.opened'])
      .order('created_at', { ascending: false }).limit(500);
    for (const e of evs ?? []) {
      if (e.type === 'email.clicked') {
        const url = (e.payload as any)?.data?.click?.link;
        if (typeof url === 'string') links.set(url, (links.get(url) ?? 0) + 1);
      }
      if (recent.length < 15) {
        const m: any = Array.isArray(e.messages) ? e.messages[0] : e.messages;
        recent.push({ to: m?.to_email ?? '', type: e.type === 'email.clicked' ? 'Clicked' : 'Opened', at: e.created_at });
      }
    }
  }
  const topLinks = [...links.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10);

  return (
    <>
      <Link href={`/b/${params.slug}/campaigns`} className="muted">← Campaigns</Link>
      <h1>{c.name}</h1>
      <p className="muted">{c.subject} · <span className="pill">{c.status}</span>{c.sent_at ? ` · sent ${new Date(c.sent_at).toLocaleString()}` : ''}</p>

      <div className="stats">
        <div className="stat"><span className="muted">Sent</span><b>{sent}</b></div>
        <div className="stat"><span className="muted">Delivered</span><b>{pct(delivered, sent)}</b></div>
        <div className="stat"><span className="muted">Opened</span><b>{pct(Number(st.opened), delivered)}</b><span className="muted small">{Number(st.opened)} people · {Number(st.total_opens)} opens</span></div>
        <div className="stat"><span className="muted">Clicked</span><b>{pct(Number(st.clicked), delivered)}</b><span className="muted small">{Number(st.clicked)} people · {Number(st.total_clicks)} clicks</span></div>
        <div className="stat"><span className="muted">Click-to-open</span><b>{pct(Number(st.clicked), Number(st.opened))}</b></div>
        <div className="stat"><span className="muted">Bounced</span><b>{pct(Number(st.bounced), sent)}</b></div>
        <div className="stat"><span className="muted">Spam complaints</span><b>{pct(Number(st.complained), sent)}</b></div>
      </div>
      <p className="muted small">Open rates are estimates: some mail apps (e.g. Apple Mail Privacy Protection) load images automatically, which inflates opens. Clicks are the more reliable signal.</p>

      <h2>Top links</h2>
      <div className="card">
        {topLinks.map(([u, n]) => <div key={u} className="row" style={{ padding: '4px 0' }}><span style={{ overflowWrap: 'anywhere' }}>{u}</span><strong>{n}</strong></div>)}
        {!topLinks.length && <p className="muted">No clicks yet.</p>}
      </div>

      <h2>Recent activity</h2>
      <div className="card"><table>
        <thead><tr><th>Contact</th><th>Event</th><th>When</th></tr></thead>
        <tbody>{recent.map((r, i) => <tr key={i}><td>{r.to}</td><td>{r.type}</td><td className="muted">{new Date(r.at).toLocaleString()}</td></tr>)}</tbody>
      </table>{!recent.length && <p className="muted">No opens or clicks yet.</p>}</div>
    </>
  );
}
