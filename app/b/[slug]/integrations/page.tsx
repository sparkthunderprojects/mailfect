import Link from 'next/link';
import { notFound } from 'next/navigation';
import { sessionClient } from '@/lib/supabase';
import { SubmitButton } from '@/components/submit-button';
import { addWebhook, deleteWebhook, toggleWebhook, testWebhook, addShop, deleteShop } from '@/app/integration-actions';
import { EVENTS, newSecret } from '@/lib/webhooks';

export default async function Integrations(
  props: { params: Promise<{ slug: string }>; searchParams: Promise<{ saved?: string; err?: string; ping?: string }> }
) {
  const searchParams = await props.searchParams;
  const params = await props.params;
  const db = sessionClient();
  const { data: brand } = await db.from('brands').select('id, name').eq('slug', params.slug).maybeSingle();
  if (!brand) notFound();
  const [eps, shops, lists, dels] = await Promise.all([
    db.from('webhook_endpoints').select('id, url, events, secret, active').eq('brand_id', brand.id).order('created_at'),
    db.from('shop_integrations').select('id, kind, token, secret, tag, add_customers, last_event_at').eq('brand_id', brand.id).order('created_at'),
    db.from('lists').select('id, name').eq('brand_id', brand.id),
    db.from('webhook_deliveries').select('id, event, status, error, created_at, webhook_endpoints(url)').eq('brand_id', brand.id).order('created_at', { ascending: false }).limit(15),
  ]);
  const app = (process.env['NEXT_PUBLIC_APP_URL'] ?? '').replace(/\/$/, '');
  const fresh = newSecret('');
  return (
    <>
      <h1>Integrations</h1>
      {searchParams.saved && <p className="ok">Saved.</p>}
      {searchParams.err && <p className="err">{searchParams.err}</p>}
      {searchParams.ping && (searchParams.ping === 'ok' ? <p className="ok">Test event delivered.</p> : <p className="err">Test failed: {searchParams.ping}</p>)}

      <h2>Webhooks (send events out)</h2>
      <p className="muted small">Sparkcampaign POSTs JSON to your address when something happens. Works with Zapier ("Catch Hook"), Make, n8n or your own code. Each request carries <code>X-Sparkcampaign-Signature</code> = <code>sha256=HMAC(secret, timestamp + "." + body)</code> and <code>X-Sparkcampaign-Timestamp</code>.</p>
      {(eps.data ?? []).map((e) => (
        <div key={e.id} className="card stack">
          <div className="row"><strong style={{ overflowWrap: 'anywhere' }}>{e.url}</strong><span className="pill">{e.active ? 'active' : 'paused'}</span></div>
          <span className="muted small">Events: {e.events?.length ? e.events.join(', ') : 'all'}</span>
          <span className="small">Signing secret: <code>{e.secret}</code></span>
          <div className="row" style={{ justifyContent: 'flex-start', gap: 8 }}>
            <form action={testWebhook.bind(null, brand.id, params.slug, e.id)}><SubmitButton pending="Sending…" className="ghost">Send test</SubmitButton></form>
            <form action={toggleWebhook.bind(null, brand.id, params.slug, e.id, !e.active)}><SubmitButton pending="…" className="ghost">{e.active ? 'Pause' : 'Resume'}</SubmitButton></form>
            <form action={deleteWebhook.bind(null, brand.id, params.slug, e.id)}><SubmitButton pending="…" className="ghost">Delete</SubmitButton></form>
          </div>
        </div>
      ))}
      <form action={addWebhook.bind(null, brand.id, params.slug)} className="card stack">
        <strong>Add a webhook</strong>
        <input name="url" type="url" placeholder="https://hooks.zapier.com/hooks/catch/…" required />
        <span className="muted small">Events (tick none for all):</span>
        <div>{EVENTS.filter((e) => e !== 'webhook.test').map((e) => <label key={e} className="row" style={{ justifyContent: 'flex-start' }}><input type="checkbox" name="events" value={e} style={{ width: 'auto' }} /><span className="small">{e}</span></label>)}</div>
        <SubmitButton pending="Adding…">Add webhook</SubmitButton>
      </form>
      <div className="card"><strong>Recent deliveries</strong>
        <table><thead><tr><th>When</th><th>Event</th><th>To</th><th>Result</th></tr></thead>
          <tbody>{(dels.data ?? []).map((d) => { const ep: any = Array.isArray(d.webhook_endpoints) ? d.webhook_endpoints[0] : d.webhook_endpoints; return (
            <tr key={d.id}><td className="muted">{new Date(d.created_at).toLocaleString()}</td><td>{d.event}</td><td style={{ overflowWrap: 'anywhere' }}>{ep?.url}</td><td>{d.error ? <span className="err">{d.error}</span> : d.status}</td></tr>); })}</tbody></table>
        {!(dels.data ?? []).length && <p className="muted">Nothing sent yet.</p>}</div>

      <h2>Online shops</h2>
      <p className="muted small">Shopify and WooCommerce tell Sparkcampaign about customers and orders. Orders are credited to the campaign the customer last clicked (Reports → Revenue). Only people who tick the marketing box at checkout are added as subscribers (Shopify); WooCommerce has no such tick-box, so turn "add customers" off unless your checkout asks for consent.</p>
      {(shops.data ?? []).map((s) => (
        <div key={s.id} className="card stack">
          <div className="row"><strong>{s.kind === 'shopify' ? 'Shopify' : 'WooCommerce'}</strong><span className="muted small">{s.last_event_at ? `last event ${new Date(s.last_event_at).toLocaleString()}` : 'no events yet'}</span></div>
          <span className="small">Webhook URL: <code style={{ overflowWrap: 'anywhere' }}>{app}/api/integrations/{s.kind}/{s.token}</code></span>
          <span className="muted small">{s.kind === 'shopify' ? 'In Shopify add webhooks for customers/create, customers/update and orders/paid (JSON), pointing at this URL. The secret below must match your Shopify webhook signing secret.' : 'In WooCommerce → Settings → Advanced → Webhooks add "Customer created" and "Order created" (and "Order updated"), delivery URL as above, secret as below.'}</span>
          <span className="small">Secret: <code>{s.secret}</code> · tag: {s.tag ?? 'none'} · add customers: {s.add_customers ? 'yes' : 'no'}</span>
          <form action={deleteShop.bind(null, brand.id, params.slug, s.id)}><SubmitButton pending="…" className="ghost">Remove</SubmitButton></form>
        </div>
      ))}
      <form action={addShop.bind(null, brand.id, params.slug)} className="card stack">
        <strong>Connect a shop</strong>
        <select name="kind"><option value="shopify">Shopify</option><option value="woocommerce">WooCommerce</option></select>
        <input name="secret" defaultValue={fresh} placeholder="Signing secret" required />
        <span className="muted small">WooCommerce: use the suggested secret. Shopify: replace it with the signing secret Shopify shows you.</span>
        <input name="tag" placeholder="Tag new customers with (optional, e.g. customer)" />
        <select name="list_id" defaultValue=""><option value="">Don't add to a list</option>{(lists.data ?? []).map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select>
        <label className="row" style={{ justifyContent: 'flex-start' }}><input type="checkbox" name="add_customers" defaultChecked style={{ width: 'auto' }} /><span className="small">Add customers as subscribers</span></label>
        <SubmitButton pending="Connecting…">Connect</SubmitButton>
      </form>

      <h2>Send people in from other tools</h2>
      <p className="muted small">Zapier, Make, n8n or your own code can add contacts with an API key (create one in <Link href={`/b/${params.slug}/settings`}>Settings</Link>): <code>POST /api/v1/contacts</code> with <code>{'{"email":"a@b.com","first_name":"Ada","tags":["vip"]}'}</code>. Only send people who have agreed to hear from you. Record sales with <code>POST /api/v1/revenue</code> and trigger automations with <code>POST /api/v1/events</code>.</p>
    </>
  );
}
