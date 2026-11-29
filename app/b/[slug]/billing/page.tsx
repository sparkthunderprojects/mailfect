import { notFound } from 'next/navigation';
import { sessionClient } from '@/lib/supabase';
import { myRole } from '@/lib/auth';
import { SubmitButton } from '@/components/submit-button';
import { PLANS, planOf, monthlyUsage, stripeConfigured } from '@/lib/billing';
import { startCheckout, openPortal } from '@/app/billing-actions';

const lim = (n: number) => (n === Infinity ? 'Unlimited' : n.toLocaleString());

export default async function Billing(
  props: { params: Promise<{ slug: string }>; searchParams: Promise<{ err?: string; saved?: string }> }
) {
  const searchParams = await props.searchParams;
  const params = await props.params;
  const db = sessionClient();
  const { data: brand } = await db.from('brands').select('id, name, plan, plan_status, stripe_customer_id').eq('slug', params.slug).maybeSingle();
  if (!brand) notFound();
  const isAdmin = (await myRole(brand.id)) === 'admin';
  const [used, { count: contacts }] = await Promise.all([
    monthlyUsage(db, brand.id),
    db.from('contacts').select('id', { count: 'exact', head: true }).eq('brand_id', brand.id),
  ]);
  const plan = planOf(brand.plan);
  const live = stripeConfigured();
  return (
    <>
      <h1>Billing & plan</h1>
      {searchParams.err && <p className="err">{searchParams.err}</p>}
      {searchParams.saved && <p className="ok">Thanks — your plan will update in a moment.</p>}
      <div className="stats">
        <div className="stat"><span className="muted">Plan</span><b>{plan.name}</b>{brand.plan_status && <span className="muted small">{brand.plan_status}</span>}</div>
        <div className="stat"><span className="muted">Emails this month</span><b>{used.toLocaleString()}</b><span className="muted small">of {lim(plan.emails)}</span></div>
        <div className="stat"><span className="muted">Contacts</span><b>{(contacts ?? 0).toLocaleString()}</b><span className="muted small">plan guide: {lim(plan.contacts)}</span></div>
      </div>
      <p className="muted small">The monthly email limit is enforced when you send a campaign. The contact figure is a guide only.</p>
      {!live && <p className="card muted small">Online payments are not connected yet, so plans can't be bought here. {brand.plan === 'internal' ? 'This brand is on the Internal plan, which has no limits.' : ''}</p>}
      <div className="card" style={{ overflowX: 'auto' }}><table><thead><tr><th>Plan</th><th>Price</th><th>Emails / month</th><th>Contacts</th><th></th></tr></thead><tbody>
        {Object.entries(PLANS).filter(([k]) => k !== 'internal').map(([k, p]) => (
          <tr key={k}><td>{p.name}{brand.plan === k ? ' ✓' : ''}</td><td>{p.price}</td><td>{lim(p.emails)}</td><td>{lim(p.contacts)}</td>
            <td>{isAdmin && live && p.stripeEnv && brand.plan !== k && <form action={startCheckout.bind(null, brand.id, params.slug, k)}><SubmitButton pending="Opening…">Choose</SubmitButton></form>}</td></tr>))}
      </tbody></table></div>
      {isAdmin && live && brand.stripe_customer_id && <form action={openPortal.bind(null, brand.id, params.slug)}><SubmitButton pending="Opening…" className="ghost">Manage subscription & invoices</SubmitButton></form>}
    </>
  );
}
