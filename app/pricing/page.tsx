import Link from 'next/link';
import { Check } from 'lucide-react';
import { sessionClient } from '@/lib/supabase';
import { SITE } from '@/lib/site';
import { SiteFooter, SiteHeader } from '@/components/site/header';

export const metadata = { title: `Pricing — ${SITE.name}` };

// Placeholder plans: edit freely before launch.
const PLANS = [
  { name: 'Free', price: '£0', note: 'to get started', emails: '3,000 emails / month', feats: ['1 brand', 'Campaigns and automations', 'Basic analytics'], hl: false },
  { name: 'Growth', price: '£25', note: 'per month', emails: '50,000 emails / month', feats: ['Unlimited brands', 'Full analytics', 'API access', 'Priority support'], hl: true },
  { name: 'Scale', price: 'Custom', note: 'talk to us', emails: '500,000+ emails / month', feats: ['Everything in Growth', 'Dedicated sending', 'Onboarding help'], hl: false },
];

export default async function Pricing() {
  let signedIn = false;
  try { signedIn = !!(await sessionClient().auth.getUser()).data.user; } catch {}
  return (
    <div className="themed min-h-screen">
      <SiteHeader signedIn={signedIn} />
      <main className="mx-auto max-w-[1120px] px-5 py-20">
        <div className="mx-auto max-w-xl text-center">
          <h1 className="!text-[40px] !tracking-[-0.03em]">Simple pricing</h1>
          <p className="mt-3 text-[15px] text-ink-2">Pay for the emails you send. No contracts.</p>
        </div>
        <div className="mt-12 grid gap-5 md:grid-cols-3">
          {PLANS.map((p) => (
            <div key={p.name} className={`v-card p-6 ${p.hl ? '!border-brand' : ''}`}>
              <div className="flex items-center justify-between"><h3 className="text-[16px] font-semibold">{p.name}</h3>{p.hl && <span className="pill !bg-brand-soft !text-brand">Most popular</span>}</div>
              <div className="mt-4 flex items-baseline gap-1.5"><span className="tnum text-[36px] font-semibold tracking-[-0.03em]">{p.price}</span><span className="text-[13px] text-ink-2">{p.note}</span></div>
              <p className="mt-1 text-[13px] font-medium text-ink-1">{p.emails}</p>
              <ul className="mt-5 space-y-2.5 text-[13px] text-ink-2">{p.feats.map((f) => <li key={f} className="flex gap-2"><Check size={16} className="shrink-0 text-success" />{f}</li>)}</ul>
              <Link href={signedIn ? '/brands' : '/early-access'} className={`mt-6 inline-flex h-10 w-full items-center justify-center rounded-md text-[13px] font-medium ${p.hl ? 'bg-brand !text-white hover:bg-brand-strong' : 'border border-line-strong !text-ink-1 hover:bg-surface-2'}`}>Get started</Link>
            </div>
          ))}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
