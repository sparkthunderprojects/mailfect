import Link from 'next/link';
import { notFound } from 'next/navigation';
import { sessionClient } from '@/lib/supabase';
import { SubmitButton } from '@/components/submit-button';
import { GrowthChart } from '@/components/growth-chart';
import { recordSale, saveReport, deleteReport } from '@/app/report-actions';
import { BENCHMARKS } from '@/lib/benchmarks';
import { campaignRows, growth, cell, COLS, DEFAULT_COLS, isPct, type ColKey } from '@/lib/reports';

const TABS = [['compare', 'Compare campaigns'], ['growth', 'Audience growth'], ['revenue', 'Revenue'], ['custom', 'Custom reports'], ['benchmarks', 'Benchmarks']] as const;
type SP = { tab?: string; ids?: string | string[]; days?: string; report?: string; cols?: string | string[]; saved?: string; err?: string };
const money = (n: number, c = 'GBP') => new Intl.NumberFormat('en-GB', { style: 'currency', currency: c }).format(n);

export default async function Reports(props: { params: Promise<{ slug: string }>; searchParams: Promise<SP> }) {
  const searchParams = await props.searchParams;
  const params = await props.params;
  const tab = TABS.some(([k]) => k === searchParams.tab) ? searchParams.tab! : 'compare';
  const db = sessionClient();
  const { data: brand } = await db.from('brands').select('id, name').eq('slug', params.slug).maybeSingle();
  if (!brand) notFound();
  const base = `/b/${params.slug}/reports`;

  let body: React.ReactNode = null;

  if (tab === 'compare') {
    const all = await campaignRows(db, brand.id);
    const picked = ([] as string[]).concat(searchParams.ids ?? []).slice(0, 5);
    const sel = all.filter((r) => picked.includes(r.id));
    const best = (f: (r: (typeof all)[number]) => number) => (sel.length > 1 ? Math.max(...sel.map(f)) : NaN);
    const rate = (n: number, d: number) => (d ? (n / d) * 100 : 0);
    const metrics: [string, (r: (typeof all)[number]) => number, (v: number) => string][] = [
      ['Recipients', (r) => r.recipients, (v) => String(v)],
      ['Open rate', (r) => rate(r.opened, r.delivered), (v) => `${v.toFixed(1)}%`],
      ['Click rate', (r) => rate(r.clicked, r.delivered), (v) => `${v.toFixed(1)}%`],
      ['Click-to-open', (r) => rate(r.clicked, r.opened), (v) => `${v.toFixed(1)}%`],
      ['Bounce rate', (r) => rate(r.bounced, r.sent), (v) => `${v.toFixed(1)}%`],
      ['Complaint rate', (r) => rate(r.complained, r.sent), (v) => `${v.toFixed(1)}%`],
      ['Orders', (r) => r.orders, (v) => String(v)],
      ['Revenue', (r) => r.revenue, (v) => money(v)],
    ];
    body = (
      <div className="stack">
        <form method="get" className="card stack">
          <input type="hidden" name="tab" value="compare" />
          <strong>Pick 2–5 sent campaigns</strong>
          {all.map((r) => (
            <label key={r.id} className="row" style={{ justifyContent: 'flex-start' }}>
              <input type="checkbox" name="ids" value={r.id} defaultChecked={picked.includes(r.id)} style={{ width: 'auto' }} />
              <span>{r.name} <span className="muted small">· {r.sent_at?.slice(0, 10)}</span></span>
            </label>
          ))}
          {!all.length && <p className="muted">No sent campaigns yet.</p>}
          <SubmitButton pending="Comparing…">Compare</SubmitButton>
        </form>
        {sel.length > 0 && (
          <div className="card" style={{ overflowX: 'auto' }}><table>
            <thead><tr><th></th>{sel.map((r) => <th key={r.id}><Link href={`/b/${params.slug}/campaigns/${r.id}`}>{r.name}</Link></th>)}</tr></thead>
            <tbody>{metrics.map(([label, f, show]) => (
              <tr key={label}><td className="muted">{label}</td>{sel.map((r) => {
                const v = f(r); const win = !['Bounce rate', 'Complaint rate'].includes(label) && v > 0 && v === best(f);
                return <td key={r.id} className="tnum" style={win ? { fontWeight: 700, color: 'var(--success)' } : undefined}>{show(v)}{win ? ' ★' : ''}</td>;
              })}</tr>
            ))}</tbody>
          </table><p className="muted small">★ = best of the selected campaigns for that row.</p></div>
        )}
        {sel.length === 1 && <p className="muted">Pick at least two to compare.</p>}
      </div>
    );
  }

  if (tab === 'growth') {
    const days = [30, 90, 365].includes(Number(searchParams.days)) ? Number(searchParams.days) : 30;
    const rows = await growth(db, brand.id, days);
    const added = rows.reduce((t, r) => t + r.added, 0), lost = rows.reduce((t, r) => t + r.lost, 0);
    body = (
      <div className="stack">
        <div className="row" style={{ justifyContent: 'flex-start', gap: 8 }}>
          {[30, 90, 365].map((d) => <Link key={d} href={`${base}?tab=growth&days=${d}`}><button type="button" className={d === days ? '' : 'ghost'}>{d} days</button></Link>)}
        </div>
        <div className="stats">
          <div className="stat"><span className="muted">Subscribers now</span><b>{rows[rows.length - 1]?.total ?? 0}</b></div>
          <div className="stat"><span className="muted">New in period</span><b>{added}</b></div>
          <div className="stat"><span className="muted">Unsubscribed in period</span><b>{lost}</b></div>
          <div className="stat"><span className="muted">Net change</span><b>{added - lost >= 0 ? '+' : ''}{added - lost}</b></div>
        </div>
        <GrowthChart data={rows} />
        <p className="muted small">New = contacts created in the period (any status). Unsubscribed = contacts who unsubscribed in the period. Subscribers over time is worked back from today's subscribed count.</p>
      </div>
    );
  }

  if (tab === 'revenue') {
    const [{ data: ev }, camps] = await Promise.all([
      db.from('revenue_events').select('id, amount, currency, order_ref, campaign_id, occurred_at, contacts(email)').eq('brand_id', brand.id).order('occurred_at', { ascending: false }).limit(500),
      campaignRows(db, brand.id),
    ]);
    const events = ev ?? [];
    const total = events.reduce((t, e) => t + Number(e.amount), 0);
    const attributed = events.filter((e) => e.campaign_id).reduce((t, e) => t + Number(e.amount), 0);
    const withRev = camps.filter((c) => c.orders > 0).sort((a, b) => b.revenue - a.revenue);
    const nameOf = new Map(camps.map((c) => [c.id, c.name]));
    body = (
      <div className="stack">
        {searchParams.saved && <p className="ok">{searchParams.saved === 'attributed' ? 'Sale recorded and credited to a campaign.' : searchParams.saved === 'duplicate' ? 'That order reference was already recorded — nothing changed.' : 'Sale recorded (no campaign click in the last 30 days, so it is unattributed).'}</p>}
        {searchParams.err && <p className="err">{searchParams.err}</p>}
        <div className="stats">
          <div className="stat"><span className="muted">Total revenue</span><b>{money(total)}</b></div>
          <div className="stat"><span className="muted">From campaigns</span><b>{money(attributed)}</b></div>
          <div className="stat"><span className="muted">Orders</span><b>{events.length}</b></div>
        </div>
        <form action={recordSale.bind(null, brand.id, params.slug)} className="card stack">
          <strong>Record a sale</strong>
          <p className="muted small">Credits the sale to the campaign this customer clicked most recently in the last 30 days. Your shop can do the same automatically by POSTing to <code>/api/v1/revenue</code> with an API key.</p>
          <input name="email" type="email" placeholder="Customer email" required />
          <div className="row" style={{ gap: 8 }}><input name="amount" type="number" step="0.01" min="0" placeholder="Amount" required /><input name="currency" defaultValue="GBP" maxLength={3} style={{ maxWidth: 90 }} /></div>
          <input name="order_ref" placeholder="Order reference (optional — stops duplicates)" />
          <SubmitButton pending="Saving…">Record sale</SubmitButton>
        </form>
        <div className="card"><strong>Revenue by campaign</strong>
          <table><thead><tr><th>Campaign</th><th>Orders</th><th>Revenue</th></tr></thead>
            <tbody>{withRev.map((c) => <tr key={c.id}><td><Link href={`/b/${params.slug}/campaigns/${c.id}`}>{c.name}</Link></td><td className="tnum">{c.orders}</td><td className="tnum">{money(c.revenue)}</td></tr>)}</tbody></table>
          {!withRev.length && <p className="muted">No campaign revenue yet.</p>}</div>
        <div className="card"><strong>Recent orders</strong>
          <table><thead><tr><th>When</th><th>Customer</th><th>Amount</th><th>Credited to</th></tr></thead>
            <tbody>{events.slice(0, 25).map((e) => { const c: any = Array.isArray(e.contacts) ? e.contacts[0] : e.contacts; return (
              <tr key={e.id}><td className="muted">{new Date(e.occurred_at).toLocaleString()}</td><td>{c?.email ?? '—'}</td><td className="tnum">{money(Number(e.amount), e.currency)}</td><td>{e.campaign_id ? nameOf.get(e.campaign_id) ?? 'Campaign' : <span className="muted">Unattributed</span>}</td></tr>); })}</tbody></table>
          {!events.length && <p className="muted">No orders recorded yet.</p>}</div>
      </div>
    );
  }

  if (tab === 'benchmarks') {
    const rows = await campaignRows(db, brand.id, { days: 90 });
    const d = rows.reduce((t, r) => t + r.delivered, 0), o = rows.reduce((t, r) => t + r.opened, 0), c = rows.reduce((t, r) => t + r.clicked, 0);
    const mine = { open: d ? (o / d) * 100 : null, click: d ? (c / d) * 100 : null, cto: o ? (c / o) * 100 : null };
    const show = (v: number | null) => (v == null ? '—' : `${v.toFixed(1)}%`);
    body = (
      <div className="stack">
        <p className="muted small">Your last 90 days ({rows.length} campaigns, {d} delivered) next to averages published by other email platforms. Platforms count things differently and many opens are inflated by Apple Mail, so use this only as a rough guide. Click rate is the more reliable number.</p>
        <div className="card" style={{ overflowX: 'auto' }}><table><thead><tr><th>Source</th><th>Open rate</th><th>Click rate</th><th>Click-to-open</th><th></th></tr></thead><tbody>
          <tr style={{ fontWeight: 700 }}><td>You (last 90 days)</td><td className="tnum">{show(mine.open)}</td><td className="tnum">{show(mine.click)}</td><td className="tnum">{show(mine.cto)}</td><td></td></tr>
          {BENCHMARKS.map((b) => <tr key={b.source}><td><a href={b.url} target="_blank" rel="noreferrer">{b.source}</a></td><td className="tnum">{show(b.open)}</td><td className="tnum">{show(b.click)}</td><td className="tnum">{show(b.cto)}</td><td className="muted small">{b.note}</td></tr>)}
        </tbody></table></div>
        {d < 100 && <p className="muted small">You have fewer than 100 delivered emails in this period, so your rates will swing a lot. Come back once you have sent more.</p>}
      </div>
    );
  }

  if (tab === 'custom') {
    const { data: saved } = await db.from('saved_reports').select('id, name, config').eq('brand_id', brand.id).order('created_at', { ascending: false });
    const loaded = (saved ?? []).find((s) => s.id === searchParams.report);
    const lc = loaded?.config as { cols?: ColKey[]; days?: number } | undefined;
    const urlCols = ([] as string[]).concat(searchParams.cols ?? []).filter((c): c is ColKey => c in COLS);
    const cols: ColKey[] = urlCols.length ? urlCols : lc?.cols?.length ? lc.cols : DEFAULT_COLS;
    const days = Number(searchParams.days) || lc?.days || 30;
    const rows = await campaignRows(db, brand.id, { days });
    const qs = `cols=${cols.join(',')}&days=${days}`;
    body = (
      <div className="stack">
        {searchParams.saved && <p className="ok">Report saved.</p>}
        {searchParams.err && <p className="err">{searchParams.err}</p>}
        {(saved ?? []).length > 0 && (
          <div className="card"><strong>Saved reports</strong>
            {(saved ?? []).map((s) => (
              <div key={s.id} className="row" style={{ padding: '4px 0' }}>
                <Link href={`${base}?tab=custom&report=${s.id}`}>{s.name}</Link>
                <form action={deleteReport.bind(null, brand.id, params.slug, s.id)}><SubmitButton pending="…" className="ghost">Delete</SubmitButton></form>
              </div>))}
          </div>
        )}
        <form method="get" className="card stack">
          <input type="hidden" name="tab" value="custom" />
          <strong>Build a report</strong>
          <div>{(Object.keys(COLS) as ColKey[]).map((k) => (
            <label key={k} className="row" style={{ justifyContent: 'flex-start' }}><input type="checkbox" name="cols" value={k} defaultChecked={cols.includes(k)} style={{ width: 'auto' }} /><span className="small">{COLS[k]}</span></label>))}</div>
          <label className="muted small">Campaigns sent in the last (days)<input name="days" type="number" min={1} max={3650} defaultValue={days} /></label>
          <div className="row" style={{ justifyContent: 'flex-start', gap: 8 }}>
            <SubmitButton pending="Running…">Run report</SubmitButton>
            <button type="submit" formAction={saveReport.bind(null, brand.id, params.slug)} className="ghost">Save as…</button>
            <input name="name" placeholder="Report name (for Save)" defaultValue={loaded?.name ?? ''} style={{ maxWidth: 220 }} />
          </div>
        </form>
        <div className="card" style={{ overflowX: 'auto' }}>
          <div className="row"><strong>{loaded ? loaded.name : 'Results'} <span className="muted small">· last {days} days · {rows.length} campaigns</span></strong>
            <a href={`${base}/export?${qs}`}><button type="button" className="ghost">Download CSV</button></a></div>
          <table><thead><tr><th>Campaign</th>{cols.map((k) => <th key={k}>{COLS[k]}</th>)}</tr></thead>
            <tbody>{rows.map((r) => <tr key={r.id}><td><Link href={`/b/${params.slug}/campaigns/${r.id}`}>{r.name}</Link></td>{cols.map((k) => <td key={k} className="tnum">{cell(r, k)}{isPct(k) ? '%' : ''}</td>)}</tr>)}</tbody></table>
          {!rows.length && <p className="muted">No campaigns sent in this period.</p>}
        </div>
      </div>
    );
  }

  return (
    <>
      <h1>Reports</h1>
      <div className="row" style={{ justifyContent: 'flex-start', gap: 8, flexWrap: 'wrap' }}>
        {TABS.map(([k, label]) => <Link key={k} href={`${base}?tab=${k}`}><button type="button" className={k === tab ? '' : 'ghost'}>{label}</button></Link>)}
      </div>
      <div style={{ marginTop: 16 }}>{body}</div>
    </>
  );
}
