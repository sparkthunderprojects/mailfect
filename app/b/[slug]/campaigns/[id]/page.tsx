import Link from 'next/link';
import { notFound } from 'next/navigation';
import { sessionClient } from '@/lib/supabase';
import { updateCampaign, sendCampaign, sendTestCampaign, unscheduleCampaign, resendToNonOpeners } from '@/app/actions';
import { SubmitButton } from '@/components/submit-button';
import { EmailPreview } from '@/components/email-preview';
import { LocalTimeField } from '@/components/local-time-field';
import { linkClicks, clickMapHtml } from '@/lib/reports';
import { checkSpam } from '@/lib/spam';
import { AiWriter } from '@/components/ai-writer';
import { aiConfigured } from '@/lib/ai';

const pct = (n: number, d: number) => (d ? `${((n / d) * 100).toFixed(1)}%` : '—');

export default async function CampaignReport(
  props: { params: Promise<{ slug: string; id: string }>; searchParams: Promise<{ saved?: string; err?: string; test?: string }> }
) {
  const searchParams = await props.searchParams;
  const params = await props.params;
  const db = sessionClient();
  const { data: brand } = await db.from('brands').select('id, from_email, physical_address').eq('slug', params.slug).maybeSingle();
  if (!brand) notFound();
  const { data: c } = await db.from('campaigns').select('id, name, subject, html, status, sent_at, recipient_count, scheduled_at, subject_b, html_b, ab_test_percent, ab_wait_hours, ab_winner, ab_decide_at, error, design, utm_enabled, list_id, segment_id, resend_of').eq('id', params.id).eq('brand_id', brand.id).maybeSingle();
  if (!c) notFound();

  if (c.status === 'draft' || c.status === 'scheduled') {
    const [lists, segments] = await Promise.all([
      db.from('lists').select('id, name').eq('brand_id', brand.id),
      db.from('segments').select('id, name').eq('brand_id', brand.id),
    ]);
    const [{ count: subscribed }, { count: inList }, { data: prev }] = await Promise.all([
      db.from('contacts').select('id', { count: 'exact', head: true }).eq('brand_id', brand.id).eq('status', 'subscribed'),
      c.list_id ? db.from('list_contacts').select('contact_id', { count: 'exact', head: true }).eq('list_id', c.list_id) : Promise.resolve({ count: null }),
      db.from('campaigns').select('recipient_count').eq('brand_id', brand.id).eq('status', 'sent').order('recipient_count', { ascending: false }).limit(1),
    ]);
    const spam = checkSpam({ subject: c.subject, html: c.html, fromEmail: brand.from_email, hasAddress: !!brand.physical_address?.trim(), audience: c.list_id ? inList ?? 0 : subscribed ?? 0, biggestPrevious: prev?.[0]?.recipient_count ?? 0 });
    const aud = c.segment_id ? `segment:${c.segment_id}` : c.list_id ? `list:${c.list_id}` : '';
    return (
      <>
        <Link href={`/b/${params.slug}/campaigns`} className="muted">← Campaigns</Link>
        <h1>{c.name}</h1>
        <p className="muted"><span className="pill">{c.status}</span>{c.scheduled_at ? ` · sends ${new Date(c.scheduled_at).toLocaleString()}` : ''}{c.resend_of ? ' · resend to non-openers' : ''}</p>
        {searchParams.saved === 'scheduled' && <p className="ok">Saved and scheduled.</p>}
        {searchParams.saved === 'draft' && <p className="ok">Draft saved.</p>}
        {searchParams.saved === 'err' && <p className="err">Could not save.</p>}
        {searchParams.test === 'ok' && <p className="ok">Test email sent to your own address.</p>}
        {searchParams.err && <p className="err">{searchParams.err}</p>}
        {c.error && !searchParams.err && <p className="err">Last attempt: {c.error}</p>}

        <Link href={`/b/${params.slug}/campaigns/${c.id}/design`}><button type="button" className="ghost">{c.design ? 'Edit in builder' : 'Open in builder'}</button></Link>
        {c.design && <p className="muted small">This email was made in the builder. Editing the HTML below replaces the builder version when you save.</p>}
        <AiWriter brandId={brand.id} enabled={aiConfigured()} />
        <form action={updateCampaign.bind(null, brand.id, params.slug, c.id)} className="card stack">
          <input name="name" defaultValue={c.name} required />
          {!c.resend_of && <select name="audience" defaultValue={aud}><option value="">All subscribed contacts</option>
            {(lists.data ?? []).length > 0 && <optgroup label="Lists">{(lists.data ?? []).map((l) => <option key={l.id} value={`list:${l.id}`}>{l.name}</option>)}</optgroup>}
            {(segments.data ?? []).length > 0 && <optgroup label="Segments">{(segments.data ?? []).map((l) => <option key={l.id} value={`segment:${l.id}`}>{l.name}</option>)}</optgroup>}</select>}
          <input name="subject" defaultValue={c.subject} required />
          <textarea name="html" defaultValue={c.html} rows={10} required />
          <details className="card"><summary><strong>A/B test (optional)</strong></summary>
            <p className="muted small">Fill in a second subject and/or body. Two small groups get A and B; after the wait, the version with more opens goes to everyone else.</p>
            <div className="stack">
              <input name="subject_b" placeholder="Subject B" defaultValue={c.subject_b ?? ''} />
              <textarea name="html_b" placeholder="Body B (leave empty to reuse body A)" defaultValue={c.html_b ?? ''} rows={5} />
              <label className="muted small">Test group size (% of audience, 10–50)<input name="ab_test_percent" type="number" min={10} max={50} defaultValue={c.ab_test_percent} /></label>
              <label className="muted small">Hours to wait before picking a winner<input name="ab_wait_hours" type="number" min={1} max={72} defaultValue={c.ab_wait_hours} /></label>
            </div>
          </details>
          <label className="row" style={{ justifyContent: 'flex-start' }}><input type="checkbox" name="utm_enabled" defaultChecked={c.utm_enabled} style={{ width: 'auto' }} /><span className="small">Add UTM tracking tags to links (utm_source, utm_medium, utm_campaign) so clicks show in your website analytics</span></label>
          <label className="muted small">Send at (your local time). Leave empty to keep as a draft.<LocalTimeField name="scheduled_at" defaultIso={c.scheduled_at} /></label>
          <SubmitButton pending="Saving…">Save</SubmitButton>
        </form>

        <h2>Deliverability check</h2>
        <div className="card stack" style={{ borderLeft: `4px solid ${spam.label === 'Good' ? 'var(--success)' : spam.label === 'Fair' ? '#d97706' : '#dc2626'}` }}>
          <strong>{spam.label === 'Good' ? '✅' : spam.label === 'Fair' ? '⚠️' : '❌'} {spam.label} — risk score {spam.score}/100 <span className="muted small">(lower is better; based on the saved version)</span></strong>
          {spam.issues.map((i, k) => <div key={k} className="small"><b>{i.severity === 'high' ? 'Fix:' : i.severity === 'medium' ? 'Consider:' : 'Minor:'}</b> {i.msg} <span className="muted">→ {i.fix}</span></div>)}
          {!spam.issues.length && <span className="small muted">No problems found. This is a guide, not a guarantee of inbox placement.</span>}
        </div>

        <h2>Preview</h2>
        <div className="card"><EmailPreview html={c.html} /></div>

        <div className="flex gap-2" style={{ marginTop: 16 }}>
          <form action={sendTestCampaign.bind(null, brand.id, params.slug, c.id)}><SubmitButton pending="Sending…" className="ghost">Send test to me</SubmitButton></form>
          {c.status === 'scheduled' && <form action={unscheduleCampaign.bind(null, brand.id, params.slug, c.id)}><SubmitButton pending="…" className="ghost">Cancel schedule</SubmitButton></form>}
          <form action={sendCampaign.bind(null, brand.id, params.slug, c.id)}><SubmitButton pending="Sending…">Send now</SubmitButton></form>
        </div>
      </>
    );
  }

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
  const clickLinks = await linkClicks(db, c.id);
  const { data: revRows } = await db.from('revenue_events').select('amount').eq('campaign_id', c.id);
  const revenue = (revRows ?? []).reduce((t, r) => t + Number(r.amount), 0);
  const topLinks = [...links.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10);

  return (
    <>
      <Link href={`/b/${params.slug}/campaigns`} className="muted">← Campaigns</Link>
      <h1>{c.name}</h1>
      <p className="muted">{c.subject} · <span className="pill">{c.status}</span>{c.sent_at ? ` · sent ${new Date(c.sent_at).toLocaleString()}` : ''}{c.ab_winner ? ` · A/B winner: version ${c.ab_winner.toUpperCase()}` : ''}{c.status === 'testing' && c.ab_decide_at ? ` · winner picked ${new Date(c.ab_decide_at).toLocaleString()}` : ''}</p>
      {c.status === 'sent' && <form action={resendToNonOpeners.bind(null, brand.id, params.slug, c.id)}><SubmitButton pending="Creating…" className="ghost">Resend to non-openers</SubmitButton></form>}

      <div className="stats">
        <div className="stat"><span className="muted">Sent</span><b>{sent}</b></div>
        <div className="stat"><span className="muted">Delivered</span><b>{pct(delivered, sent)}</b></div>
        <div className="stat"><span className="muted">Opened</span><b>{pct(Number(st.opened), delivered)}</b><span className="muted small">{Number(st.opened)} people · {Number(st.total_opens)} opens</span></div>
        <div className="stat"><span className="muted">Clicked</span><b>{pct(Number(st.clicked), delivered)}</b><span className="muted small">{Number(st.clicked)} people · {Number(st.total_clicks)} clicks</span></div>
        <div className="stat"><span className="muted">Click-to-open</span><b>{pct(Number(st.clicked), Number(st.opened))}</b></div>
        <div className="stat"><span className="muted">Bounced</span><b>{pct(Number(st.bounced), sent)}</b></div>
        <div className="stat"><span className="muted">Spam complaints</span><b>{pct(Number(st.complained), sent)}</b></div>
        <div className="stat"><span className="muted">Revenue</span><b>{new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP' }).format(revenue)}</b><span className="muted small">{(revRows ?? []).length} orders</span></div>
      </div>
      <p className="muted small">Open rates are estimates: some mail apps (e.g. Apple Mail Privacy Protection) load images automatically, which inflates opens. Clicks are the more reliable signal.</p>

      <h2>Top links</h2>
      <div className="card">
        {topLinks.map(([u, n]) => <div key={u} className="row" style={{ padding: '4px 0' }}><span style={{ overflowWrap: 'anywhere' }}>{u}</span><strong>{n}</strong></div>)}
        {!topLinks.length && <p className="muted">No clicks yet.</p>}
      </div>

      <h2>Click map</h2>
      <p className="muted small">Your email with the number of people who clicked each link shown next to it.</p>
      <div className="card"><EmailPreview html={clickMapHtml(c.html, clickLinks, delivered)} /></div>
      <p><a href={`/b/${params.slug}/campaigns/${c.id}/export`}><button type="button" className="ghost">Download recipients CSV</button></a></p>

      <h2>Recent activity</h2>
      <div className="card"><table>
        <thead><tr><th>Contact</th><th>Event</th><th>When</th></tr></thead>
        <tbody>{recent.map((r, i) => <tr key={i}><td>{r.to}</td><td>{r.type}</td><td className="muted">{new Date(r.at).toLocaleString()}</td></tr>)}</tbody>
      </table>{!recent.length && <p className="muted">No opens or clicks yet.</p>}</div>
    </>
  );
}
