import { notFound } from 'next/navigation';
import { sessionClient } from '@/lib/supabase';

export default async function Dashboard({ params }: { params: { slug: string } }) {
  const db = sessionClient();
  const { data: brand } = await db.from('brands').select('id, name, from_name, from_email').eq('slug', params.slug).maybeSingle();
  if (!brand) notFound();
  const b = brand.id;
  const since = new Date(Date.now() - 30 * 864e5).toISOString();
  const count = async (q: any) => (await q).count ?? 0;

  const [subscribed, total, unsub, sent30, delivered30, bounced30, complained30, failed30, campaigns, recent] = await Promise.all([
    count(db.from('contacts').select('id', { count: 'exact', head: true }).eq('brand_id', b).eq('status', 'subscribed')),
    count(db.from('contacts').select('id', { count: 'exact', head: true }).eq('brand_id', b)),
    count(db.from('contacts').select('id', { count: 'exact', head: true }).eq('brand_id', b).eq('status', 'unsubscribed')),
    count(db.from('messages').select('id', { count: 'exact', head: true }).eq('brand_id', b).gte('created_at', since)),
    count(db.from('messages').select('id', { count: 'exact', head: true }).eq('brand_id', b).gte('created_at', since).eq('status', 'delivered')),
    count(db.from('messages').select('id', { count: 'exact', head: true }).eq('brand_id', b).gte('created_at', since).eq('status', 'bounced')),
    count(db.from('messages').select('id', { count: 'exact', head: true }).eq('brand_id', b).gte('created_at', since).eq('status', 'complained')),
    count(db.from('messages').select('id', { count: 'exact', head: true }).eq('brand_id', b).gte('created_at', since).eq('status', 'failed')),
    db.from('campaigns').select('id, name, status, recipient_count, sent_at').eq('brand_id', b).order('created_at', { ascending: false }).limit(5),
    db.from('messages').select('to_email, subject, kind, status, error, created_at').eq('brand_id', b).order('created_at', { ascending: false }).limit(10),
  ]);
  const { data: bs } = await db.rpc('brand_stats', { p_brand: b, p_since: since });
  const e = (bs as any[])?.[0] ?? { delivered: 0, opened: 0, clicked: 0 };
  const rate = (n: number) => (Number(e.delivered) ? `${((Number(n) / Number(e.delivered)) * 100).toFixed(1)}%` : '—');
  const pct = (n: number) => (sent30 ? `${((n / sent30) * 100).toFixed(1)}%` : '—');

  return (
    <>
      <h1>{brand.name}</h1>
      <p className="muted">Last 30 days</p>
      <div className="stats">
        <div className="stat"><span className="muted">Subscribers</span><b>{subscribed}</b></div>
        <div className="stat"><span className="muted">Total contacts</span><b>{total}</b></div>
        <div className="stat"><span className="muted">Unsubscribed</span><b>{unsub}</b></div>
        <div className="stat"><span className="muted">Emails sent</span><b>{sent30}</b></div>
        <div className="stat"><span className="muted">Delivered</span><b>{pct(delivered30)}</b></div>
        <div className="stat"><span className="muted">Opened</span><b>{rate(e.opened)}</b></div>
        <div className="stat"><span className="muted">Clicked</span><b>{rate(e.clicked)}</b></div>
        <div className="stat"><span className="muted">Bounced</span><b>{pct(bounced30)}</b></div>
        <div className="stat"><span className="muted">Spam complaints</span><b>{pct(complained30)}</b></div>
        <div className="stat"><span className="muted">Failed</span><b>{failed30}</b></div>
      </div>

      <h2>Recent campaigns</h2>
      <div className="card">
        {(campaigns.data ?? []).map((c) => (
          <div key={c.id} className="row" style={{ padding: '6px 0' }}>
            <strong>{c.name}</strong><span className="pill">{c.status} · {c.recipient_count}</span>
          </div>
        ))}
        {!campaigns.data?.length && <p className="muted">No campaigns yet.</p>}
      </div>

      <h2>Recent messages</h2>
      <div className="card"><table>
        <thead><tr><th>To</th><th>Subject</th><th>Type</th><th>Status</th></tr></thead>
        <tbody>{(recent.data ?? []).map((m, i) => (
          <tr key={i}><td>{m.to_email}</td><td>{m.subject}</td><td>{m.kind}</td>
            <td><span className="pill">{m.status}</span>{m.error && <span className="err"> {m.error}</span>}</td></tr>
        ))}</tbody>
      </table>{!recent.data?.length && <p className="muted">Nothing sent yet.</p>}</div>
    </>
  );
}
