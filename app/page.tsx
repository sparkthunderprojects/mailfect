import Link from 'next/link';
import { BarChart3, Building2, MailCheck, Send, ShieldCheck, Users, Workflow, Code2, ArrowRight } from 'lucide-react';
import { sessionClient } from '@/lib/supabase';
import { SITE } from '@/lib/site';
import { SiteFooter, SiteHeader } from '@/components/site/header';

export const metadata = { title: `${SITE.name} — ${SITE.tagline}`, description: 'Send campaigns, automate welcome emails and see exactly what gets delivered, opened and clicked. One platform for every brand you run.' };

const FEATURES = [
  { icon: Send, title: 'Campaigns', text: 'Write once, send to your whole audience or a single list, with merge tags like {{first_name}}.' },
  { icon: Workflow, title: 'Automations', text: 'Welcome emails go out the moment someone signs up on your site, with no manual sending.' },
  { icon: BarChart3, title: 'Real analytics', text: 'Delivery, opens, clicks and bounces per campaign, with a daily chart for each brand.' },
  { icon: Users, title: 'Contacts & CSV import', text: 'Import your list with a consent check, search and filter it, and export any time.' },
  { icon: Building2, title: 'Many brands, one login', text: 'Run every business from one account, each with its own sender, audience and reports.' },
  { icon: ShieldCheck, title: 'Consent-first', text: 'One-click unsubscribe, automatic suppression of bounces and complaints, and a required postal address.' },
  { icon: MailCheck, title: 'Built for inboxes', text: 'Sends from your own verified domain with SPF, DKIM and DMARC, so your mail looks legitimate.' },
  { icon: Code2, title: 'API for your apps', text: 'Trigger transactional and welcome emails from your own sites with a simple API key.' },
];

export default async function Landing() {
  let signedIn = false;
  try { signedIn = !!(await sessionClient().auth.getUser()).data.user; } catch {}
  const cta = signedIn ? '/brands' : '/login';
  return (
    <div className="themed min-h-screen">
      <SiteHeader signedIn={signedIn} />
      <main>
        <section className="v-aurora bg-[#090B11] text-white">
          <div className="relative z-10 mx-auto max-w-[1120px] px-5 py-24 text-center sm:py-32">
            <span className="inline-flex items-center gap-2 rounded-pill border border-white/15 bg-white/5 px-3 py-1 text-[12px] text-white/80"><span className="v-live-dot" /> Now sending for real brands</span>
            <h1 className="mx-auto mt-6 max-w-3xl !text-[44px] !font-semibold !leading-[1.08] !tracking-[-0.035em] !text-white sm:!text-[60px]">Email marketing that works for every brand you run.</h1>
            <p className="mx-auto mt-5 max-w-xl text-[17px] leading-7 text-white/70">Send campaigns, automate welcome emails and see exactly what was delivered, opened and clicked, all from one dashboard.</p>
            <div className="mt-9 flex flex-wrap justify-center gap-3">
              <Link href={cta} className="inline-flex h-11 items-center gap-2 rounded-md bg-white px-6 text-[14px] font-semibold !text-[#090B11] hover:bg-white/90">{signedIn ? 'Open dashboard' : 'Sign in'} <ArrowRight size={16} /></Link>
              <Link href="/pricing" className="inline-flex h-11 items-center rounded-md border border-white/20 px-6 text-[14px] font-medium !text-white hover:bg-white/10">See pricing</Link>
            </div>
          </div>
        </section>

        <section id="features" className="mx-auto max-w-[1120px] px-5 py-20">
          <div className="mx-auto max-w-xl text-center">
            <h2 className="!mt-0 text-[30px] leading-[1.2] font-semibold tracking-[-0.03em]">Everything you need to reach your audience</h2>
            <p className="mt-3 text-[15px] text-ink-2">The essentials, done properly, without the clutter.</p>
          </div>
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map(({ icon: Icon, title, text }) => (
              <div key={title} className="v-card p-5">
                <span className="grid h-10 w-10 place-items-center rounded-md bg-brand-soft text-brand"><Icon size={19} /></span>
                <h3 className="mt-4 text-[15px] font-semibold">{title}</h3>
                <p className="mt-1.5 text-[13px] leading-5 text-ink-2">{text}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="border-y border-line bg-surface">
          <div className="mx-auto grid max-w-[1120px] gap-10 px-5 py-20 lg:grid-cols-2 lg:items-center">
            <div>
              <h2 className="!mt-0 text-[30px] leading-[1.2] font-semibold tracking-[-0.03em]">Know what actually landed</h2>
              <p className="mt-3 text-[15px] leading-6 text-ink-2">Every send is tracked from delivery to click. See which campaigns work, which links people tap, and catch bounces and spam complaints before they hurt your reputation.</p>
              <ul className="mt-6 space-y-3 text-[14px] text-ink-1">
                {['Delivery, open and click rates per campaign', 'Top links and recent activity', 'Daily charts across 7, 30 and 90 days'].map((t) => <li key={t} className="flex gap-2.5"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand" />{t}</li>)}
              </ul>
            </div>
            <div className="v-card p-5">
              <div className="grid grid-cols-3 gap-3 text-center">
                {[['Delivered', '98.4%'], ['Opened', '46.2%'], ['Clicked', '9.8%']].map(([l, v]) => (
                  <div key={l} className="rounded-md bg-surface-2 p-4"><div className="v-label">{l}</div><div className="tnum mt-1 text-[24px] font-semibold">{v}</div></div>
                ))}
              </div>
              <p className="mt-3 text-center text-[11px] text-ink-3">Example figures</p>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-[1120px] px-5 py-20 text-center">
          <h2 className="!mt-0 text-[30px] leading-[1.2] font-semibold tracking-[-0.03em]">Ready to send your first campaign?</h2>
          <Link href={cta} className="mt-7 inline-flex h-11 items-center gap-2 rounded-md bg-brand px-6 text-[14px] font-semibold !text-white hover:bg-brand-strong">{signedIn ? 'Open dashboard' : 'Sign in'} <ArrowRight size={16} /></Link>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
