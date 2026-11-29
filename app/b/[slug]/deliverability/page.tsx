import Link from 'next/link';
import { notFound } from 'next/navigation';
import { sessionClient } from '@/lib/supabase';
import { authChecks, bounceBand, complaintBand, type Band } from '@/lib/deliverability';
import { campaignRows } from '@/lib/reports';

const COL: Record<string, string> = { pass: 'var(--success)', good: 'var(--success)', warn: '#d97706', bad: '#dc2626', fail: '#dc2626', unknown: 'var(--text-3)', none: 'var(--text-3)' };
const ICON: Record<string, string> = { pass: '✅', good: '✅', warn: '⚠️', bad: '❌', fail: '❌', unknown: '❔', none: '➖' };
const pct = (n: number, d: number) => (d ? (n / d) * 100 : 0);
const f = (n: number) => `${n.toFixed(n < 1 && n > 0 ? 2 : 1)}%`;

export default async function Deliverability(props: { params: Promise<{ slug: string }> }) {
  const params = await props.params;
  const db = sessionClient();
  const { data: brand } = await db.from('brands').select('id, name, from_email, sending_domain').eq('slug', params.slug).maybeSingle();
  if (!brand) notFound();
  const domain = (brand.sending_domain || brand.from_email.split('@')[1] || '').toLowerCase();
  const since = new Date(Date.now() - 30 * 864e5).toISOString();
  const [checks, stats, camps, statusCounts, inactive] = await Promise.all([
    domain ? authChecks(domain) : Promise.resolve([]),
    db.rpc('brand_stats', { p_brand: brand.id, p_since: since }),
    campaignRows(db, brand.id, { days: 90 }),
    Promise.all(['subscribed', 'unsubscribed', 'bounced', 'complained', 'pending'].map(async (s) => [s, (await db.from('contacts').select('id', { count: 'exact', head: true }).eq('brand_id', brand.id).eq('status', s)).count ?? 0] as const)),
    db.from('contacts').select('id', { count: 'exact', head: true }).eq('brand_id', brand.id).contains('tags', ['inactive']),
  ]);
  const s = ((stats.data as Record<string, number>[] | null) ?? [])[0] ?? {};
  const sent = Number(s['sent'] ?? 0), bounced = Number(s['bounced'] ?? 0), complained = Number(s['complained'] ?? 0), delivered = Number(s['delivered'] ?? 0), opened = Number(s['opened'] ?? 0);
  const bBand = bounceBand(pct(bounced, sent), sent), cBand = complaintBand(pct(complained, sent), sent);
  const fails = checks.filter((c) => c.status === 'fail').length;
  const overall: Band = bBand === 'bad' || cBand === 'bad' || fails > 0 ? 'bad' : bBand === 'warn' || cBand === 'warn' || checks.some((c) => c.status === 'warn') ? 'warn' : sent < 20 ? 'none' : 'good';
  const counts = Object.fromEntries(statusCounts);

  return (
    <>
      <h1>Deliverability</h1>
      <p className="muted">How likely your email is to reach inboxes, for {brand.name} ({domain || 'no sending domain'}).</p>
      <div className="card" style={{ borderLeft: `4px solid ${COL[overall]}` }}>
        <strong>{ICON[overall]} {overall === 'good' ? 'Looking healthy' : overall === 'warn' ? 'Needs attention' : overall === 'bad' ? 'Problems found' : 'Not enough sending yet to judge'}</strong>
        <p className="muted small">Based on your domain's DNS setup and the last 30 days of sending. This is a guide: only the mailbox providers decide what lands in the inbox.</p>
      </div>

      <h2>Domain authentication</h2>
      <p className="muted small">Gmail and Yahoo require SPF and DKIM, and a DMARC record, from anyone sending in bulk. Checked live from your DNS.</p>
      <div className="card stack">
        {checks.map((c) => <div key={c.key}><strong style={{ color: COL[c.status] }}>{ICON[c.status]} {c.label}</strong> <span className="small">{c.detail}</span>{c.fix && <div className="muted small">→ {c.fix}</div>}</div>)}
        {!checks.length && <p className="muted">Set a sending domain in <Link href={`/b/${params.slug}/settings`}>Settings</Link>.</p>}
      </div>

      <h2>Last 30 days</h2>
      <div className="stats">
        <div className="stat"><span className="muted">Emails sent</span><b>{sent}</b></div>
        <div className="stat"><span className="muted">Bounce rate</span><b style={{ color: COL[bBand] }}>{f(pct(bounced, sent))}</b><span className="muted small">aim under 2%</span></div>
        <div className="stat"><span className="muted">Spam complaints</span><b style={{ color: COL[cBand] }}>{f(pct(complained, sent))}</b><span className="muted small">keep under 0.1%, never reach 0.3%</span></div>
        <div className="stat"><span className="muted">Open rate</span><b>{f(pct(opened, delivered))}</b><span className="muted small">estimate</span></div>
      </div>
      {sent < 20 && <p className="muted small">Rates are shown but not judged until you have sent at least 20 emails in the period.</p>}

      <h2>Campaigns (last 90 days)</h2>
      <div className="card" style={{ overflowX: 'auto' }}><table><thead><tr><th>Campaign</th><th>Sent</th><th>Bounce</th><th>Complaints</th><th>Open rate</th></tr></thead><tbody>
        {camps.map((c) => { const bb = bounceBand(pct(c.bounced, c.sent), c.sent), cc = complaintBand(pct(c.complained, c.sent), c.sent); return (
          <tr key={c.id}><td><Link href={`/b/${params.slug}/campaigns/${c.id}`}>{c.name}</Link></td><td className="tnum">{c.sent}</td>
            <td className="tnum" style={{ color: COL[bb] }}>{f(pct(c.bounced, c.sent))}</td><td className="tnum" style={{ color: COL[cc] }}>{f(pct(c.complained, c.sent))}</td><td className="tnum">{f(pct(c.opened, c.delivered))}</td></tr>); })}
      </tbody></table>{!camps.length && <p className="muted">No campaigns sent in this period.</p>}</div>

      <h2>List health</h2>
      <div className="stats">
        <div className="stat"><span className="muted">Subscribed</span><b>{counts['subscribed']}</b></div>
        <div className="stat"><span className="muted">Unsubscribed</span><b>{counts['unsubscribed']}</b></div>
        <div className="stat"><span className="muted">Suppressed (bounced)</span><b>{counts['bounced']}</b></div>
        <div className="stat"><span className="muted">Suppressed (complained)</span><b>{counts['complained']}</b></div>
        <div className="stat"><span className="muted">Tagged inactive</span><b>{inactive.count ?? 0}</b></div>
      </div>
      <p className="muted small">Bounced and complained contacts are removed from sending automatically. Use Contacts → "Tag inactive" to find people who never open, then stop mailing them or run a win-back journey.</p>

      <h2>Warming up a new domain</h2>
      <div className="card stack small">
        <p>Mailbox providers trust senders who build volume gradually. A common plan for a new domain or a big list (adjust to your engagement; if bounces or complaints rise, slow down):</p>
        <p>Days 1–2: your most engaged 50–100 people · Days 3–5: 250–500 · Week 2: 1,000–2,500 · Week 3: 5,000–10,000 · Then roughly double every few days while bounces stay under 2% and complaints under 0.1%. Send to recent openers and clickers first. The pre-send check warns you when a send is more than 5× your largest previous one.</p>
      </div>

      <h2>Do you need a dedicated IP?</h2>
      <div className="card stack small">
        <p><b>Probably not yet.</b> By default your mail goes out from your provider's shared, closely monitored IP pools, which is the right choice for most senders. A dedicated IP only helps when you send large, steady volumes; it does not fix poor list quality, and it makes your own sending habits more visible.</p>
        <p>With Resend (your current provider) a dedicated IP is a paid add-on on the Scale plan or higher, intended for senders doing more than about 3,000 emails a day. Resend sets up the IP pool and warms it up automatically; your domains must already be verified. You request it from the Resend dashboard (or via their support). Plans and prices change, so check <a href="https://resend.com/features/dedicated-ips" target="_blank" rel="noreferrer">resend.com/features/dedicated-ips</a> before deciding.</p>
        <p>Revisit this when you regularly send over a few thousand emails a day and your bounce and complaint rates stay low.</p>
      </div>
    </>
  );
}
