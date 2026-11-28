import Link from 'next/link';
import { ArrowRight, Check, Building2, ShieldCheck, MailCheck, Code2 } from 'lucide-react';
import { sessionClient } from '@/lib/supabase';
import { SITE } from '@/lib/site';
import { SiteFooter, SiteHeader } from '@/components/site/header';
import { Reveal } from '@/components/site/reveal';
import { ContactsMock, DashboardMock, EmailMock, FlowMock, StatsMock } from '@/components/site/mocks';

export const metadata = { title: `${SITE.name} — ${SITE.tagline}`, description: 'Send campaigns, automate welcome emails and see exactly what gets delivered, opened and clicked. One platform for every brand you run.' };

const CARDS = [
  { title: 'Design emails with ease', text: 'Write campaigns and reusable templates with merge tags that personalise every message.', pts: ['Reusable templates', 'Merge tags like {{first_name}}', 'Preview before you send'], mock: <EmailMock />, tint: 'from-indigo-500/10' },
  { title: 'Automate the welcome', text: 'The moment someone signs up on your site, their welcome email is already on its way.', pts: ['Triggered by your own apps', 'Safe retries, no double sends', 'Every send reported'], mock: <FlowMock />, tint: 'from-emerald-500/10' },
  { title: 'See what really lands', text: 'Track delivery, opens, clicks and bounces for every campaign, and watch the trend daily.', pts: ['Per-campaign reports', 'Top links clicked', '7, 30 and 90 day charts'], mock: <StatsMock />, tint: 'from-amber-500/10' },
  { title: 'Own your audience', text: 'Import a CSV with a consent check, search and filter your list, and export it whenever you like.', pts: ['CSV import and export', 'Lists and statuses', 'Opt-outs always respected'], mock: <ContactsMock />, tint: 'from-fuchsia-500/10' },
];

const STEPS = [
  ['Add your brand', 'Create a brand, set the sender name and address, and verify your domain so mail comes from you.'],
  ['Bring your audience', 'Import a list or let your website add people automatically when they sign up.'],
  ['Send and learn', 'Launch a campaign or an automation, then watch the results arrive in real time.'],
];

export default async function Landing() {
  let signedIn = false;
  try { signedIn = !!(await sessionClient().auth.getUser()).data.user; } catch {}
  const cta = signedIn ? '/brands' : '/early-access';
  return (
    <div className="themed min-h-screen">
      <SiteHeader signedIn={signedIn} />
      <main>
        <section className="v-aurora bg-[#090B11] text-white">
          <div className="relative z-10 mx-auto max-w-[1200px] px-5 pb-0 pt-20 text-center sm:pt-28">
            <Reveal>
              <h1 className="mx-auto max-w-4xl !text-[44px] !font-semibold !leading-[1.05] !tracking-[-0.04em] !text-white sm:!text-[68px]">
                Turn your audience into <span className="bg-gradient-to-r from-indigo-300 via-violet-300 to-fuchsia-300 bg-clip-text text-transparent">customers that stay</span>
              </h1>
              <p className="mx-auto mt-6 max-w-2xl text-[18px] leading-8 text-white/70">Send campaigns, automate welcome emails and see exactly what was delivered, opened and clicked, for every brand you run, from one dashboard.</p>
              <div className="mt-9 flex flex-wrap justify-center gap-3">
                <Link href={cta} className="inline-flex h-12 items-center gap-2 rounded-pill bg-white px-7 text-[15px] font-semibold !text-[#090B11] hover:bg-white/90">{signedIn ? 'Open dashboard' : 'Get started'} <ArrowRight size={17} /></Link>
                <Link href="/pricing" className="inline-flex h-12 items-center rounded-pill border border-white/25 px-7 text-[15px] font-medium !text-white hover:bg-white/10">See pricing</Link>
              </div>
              <div className="mt-6 flex flex-wrap justify-center gap-x-6 gap-y-2 text-[13px] text-white/60">
                {['Consent-first sending', 'One-click unsubscribe', 'Your own sending domain'].map((t) => <span key={t} className="flex items-center gap-1.5"><Check size={14} className="text-emerald-400" />{t}</span>)}
              </div>
            </Reveal>
            <Reveal delay={0.15} className="mt-16"><DashboardMock /></Reveal>
          </div>
        </section>

        <section id="features" className="bg-canvas">
          <div className="mx-auto max-w-[1200px] px-5 py-24">
            <Reveal className="max-w-2xl"><h2 className="!mt-0 text-[38px] font-semibold leading-[1.1] tracking-[-0.035em]">Everything you need to grow, nothing you don't</h2></Reveal>
            <div className="mt-12 grid gap-5 md:grid-cols-2">
              {CARDS.map((c, i) => (
                <Reveal key={c.title} delay={(i % 2) * 0.08}>
                  <div className="v-card grid h-full gap-6 overflow-hidden !rounded-xl p-7 sm:grid-cols-[1fr_auto] sm:items-center">
                    <div>
                      <h3 className="text-[22px] font-semibold tracking-[-0.02em]">{c.title}</h3>
                      <p className="mt-2 text-[14px] leading-6 text-ink-2">{c.text}</p>
                      <ul className="mt-4 space-y-2 text-[13px] text-ink-1">{c.pts.map((p) => <li key={p} className="flex gap-2"><Check size={16} className="mt-0.5 shrink-0 text-success" />{p}</li>)}</ul>
                    </div>
                    <div className={`rounded-xl bg-gradient-to-br ${c.tint} to-transparent p-5`}>{c.mock}</div>
                  </div>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        <section className="bg-[#0E1018] text-white">
          <div className="mx-auto grid max-w-[1200px] gap-10 px-5 py-20 text-center sm:grid-cols-3">
            {[['Unlimited', 'brands under one login'], ['1-click', 'unsubscribe on every email'], ['Opens + clicks', 'tracked on every send']].map(([v, l], i) => (
              <Reveal key={v} delay={i * 0.08}><div className="pb-1 text-[40px] font-semibold leading-[1.2] tracking-[-0.03em] sm:text-[48px]"><span className="bg-gradient-to-r from-indigo-300 to-fuchsia-300 bg-clip-text text-transparent">{v}</span></div><div className="mt-2 text-[14px] text-white/60">{l}</div></Reveal>
            ))}
          </div>
        </section>

        <section id="how-it-works" className="mx-auto max-w-[1200px] px-5 py-24">
          <Reveal className="mx-auto max-w-2xl text-center"><h2 className="!mt-0 text-[38px] font-semibold leading-[1.1] tracking-[-0.035em]">Up and sending in three steps</h2></Reveal>
          <div className="mt-14 grid gap-6 md:grid-cols-3">
            {STEPS.map(([t, d], i) => (
              <Reveal key={t} delay={i * 0.08}><div className="v-card h-full p-7"><span className="v-brand-gradient grid h-10 w-10 place-items-center rounded-full text-[15px] font-semibold text-white">{i + 1}</span><h3 className="mt-5 text-[18px] font-semibold">{t}</h3><p className="mt-2 text-[14px] leading-6 text-ink-2">{d}</p></div></Reveal>
            ))}
          </div>
        </section>

        <section id="developers" className="border-y border-line bg-surface">
          <div className="mx-auto grid max-w-[1200px] items-center gap-12 px-5 py-24 lg:grid-cols-2">
            <Reveal>
              <span className="pill !bg-brand-soft !text-brand"><Code2 size={13} className="mr-1.5" /> For developers</span>
              <h2 className="mt-4 text-[38px] font-semibold leading-[1.1] tracking-[-0.035em]">Connect your own apps with one API call</h2>
              <p className="mt-4 text-[15px] leading-7 text-ink-2">Tell {SITE.name} when something happens on your website, such as a sign-up, and it adds the contact and runs your automations. Retries are safe, so nobody gets the same email twice.</p>
            </Reveal>
            <Reveal delay={0.1}>
              <pre className="overflow-x-auto rounded-xl border border-line bg-[#0B0D14] p-5 text-[12.5px] leading-6 text-slate-200"><code className="!bg-transparent !p-0 font-mono">{`POST /api/v1/events
Authorization: Bearer mfk_...

{
  "event": "user.signed_up",
  "email": "ada@example.com",
  "first_name": "Ada",
  "event_id": "user_123"
}`}</code></pre>
            </Reveal>
          </div>
        </section>

        <section className="mx-auto max-w-[1200px] px-5 py-24">
          <div className="grid gap-5 md:grid-cols-3">
            {[[ShieldCheck, 'Built for consent', 'Every list import needs a consent confirmation, and opt-outs are never re-subscribed.'], [MailCheck, 'Built for inboxes', 'Send from your own verified domain with SPF, DKIM and DMARC in place.'], [Building2, 'Built for many brands', 'Separate senders, audiences and reports for every business you run.']].map(([I, t, d]: any, i) => (
              <Reveal key={t} delay={i * 0.08}><div className="v-card h-full p-6"><span className="grid h-11 w-11 place-items-center rounded-lg bg-brand-soft text-brand"><I size={21} /></span><h3 className="mt-4 text-[17px] font-semibold">{t}</h3><p className="mt-1.5 text-[14px] leading-6 text-ink-2">{d}</p></div></Reveal>
            ))}
          </div>
        </section>

        <section className="v-aurora bg-[#090B11] text-white">
          <div className="relative z-10 mx-auto max-w-[900px] px-5 py-24 text-center">
            <h2 className="!mt-0 text-[40px] font-semibold leading-[1.1] tracking-[-0.035em] !text-white sm:text-[52px]">Ready to send your first campaign?</h2>
            <div className="mt-9 flex flex-wrap justify-center gap-3">
              <Link href={cta} className="inline-flex h-12 items-center gap-2 rounded-pill bg-white px-7 text-[15px] font-semibold !text-[#090B11] hover:bg-white/90">{signedIn ? 'Open dashboard' : 'Get started'} <ArrowRight size={17} /></Link>
              <Link href="/pricing" className="inline-flex h-12 items-center rounded-pill border border-white/25 px-7 text-[15px] font-medium !text-white hover:bg-white/10">See pricing</Link>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
