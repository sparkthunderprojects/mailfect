import Link from 'next/link';
import { ArrowRight, Check } from 'lucide-react';
import { sessionClient } from '@/lib/supabase';
import { SITE } from '@/lib/site';
import { SiteFooter, SiteHeader } from '@/components/site/header';
import { Reveal } from '@/components/site/reveal';
import { ContactsMock, EmailMock, FlowMock, StatsMock } from '@/components/site/mocks';

export const metadata = { title: `Features — ${SITE.name}`, description: 'Campaigns, automations, analytics, contacts and an API, for every brand you run.' };

const SECTIONS = [
  { id: 'campaigns', title: 'Campaigns', lead: 'Write a message once and send it to your whole audience or a single list.', pts: ['Subject and HTML body with merge tags', 'Send to everyone subscribed or to a chosen list', 'A postal address and unsubscribe link added automatically', 'Throttled sending so you stay within provider limits'], mock: <EmailMock /> },
  { id: 'automations', title: 'Automations', lead: 'Trigger emails from events in your own apps, like a new sign-up.', pts: ['Welcome emails sent the moment someone joins', 'One API call from any website or app', 'Retry-safe, so nobody gets the same email twice', 'Every automated send appears in your reports'], mock: <FlowMock /> },
  { id: 'analytics', title: 'Analytics', lead: 'Know exactly what happened to every email you sent.', pts: ['Delivered, opened, clicked, bounced and spam complaints', 'Top links for each campaign', 'Daily charts across 7, 30 and 90 days', 'Honest open rates, with a note about Apple Mail inflating them'], mock: <StatsMock /> },
  { id: 'contacts', title: 'Contacts', lead: 'A clean audience you actually have permission to email.', pts: ['CSV import with a required consent confirmation', 'Search, filter by status and export to CSV', 'Unsubscribed contacts are never re-subscribed', 'Bounces and complaints are suppressed automatically'], mock: <ContactsMock /> },
];

const MORE = [['Many brands, one login', 'Each brand has its own sender, audience, templates and reports.'], ['Your own domain', 'Send from your verified domain with SPF, DKIM and DMARC.'], ['One-click unsubscribe', 'Built into every marketing email, including the list-unsubscribe header.'], ['API keys', 'Create keys per brand to connect your apps securely.'], ['Dark and light themes', 'A dashboard that is easy on the eyes at any hour.'], ['Transactional email', 'Send order confirmations and notices from named templates.']];

export default async function Features() {
  let signedIn = false;
  try { signedIn = !!(await sessionClient().auth.getUser()).data.user; } catch {}
  const cta = signedIn ? '/brands' : '/early-access';
  return (
    <div className="themed min-h-screen">
      <SiteHeader signedIn={signedIn} />
      <main>
        <section className="mx-auto max-w-[900px] px-5 pb-6 pt-20 text-center">
          <Reveal><h1 className="!text-[46px] !leading-[1.08] !tracking-[-0.04em] sm:!text-[58px]">Everything you need to reach your audience</h1>
            <p className="mx-auto mt-5 max-w-xl text-[17px] leading-8 text-ink-2">The essentials of email marketing, built properly and kept simple.</p></Reveal>
        </section>
        {SECTIONS.map((s, i) => (
          <section key={s.id} id={s.id} className={i % 2 ? 'border-y border-line bg-surface' : ''}>
            <div className={`mx-auto grid max-w-[1100px] items-center gap-12 px-5 py-20 lg:grid-cols-2 ${i % 2 ? '' : ''}`}>
              <Reveal className={i % 2 ? 'lg:order-2' : ''}>
                <h2 className="!mt-0 text-[34px] font-semibold tracking-[-0.03em]">{s.title}</h2>
                <p className="mt-3 text-[16px] leading-7 text-ink-2">{s.lead}</p>
                <ul className="mt-6 space-y-3 text-[14px]">{s.pts.map((p) => <li key={p} className="flex gap-2.5"><Check size={17} className="mt-0.5 shrink-0 text-success" />{p}</li>)}</ul>
              </Reveal>
              <Reveal delay={0.1}><div className="rounded-2xl bg-gradient-to-br from-indigo-500/10 via-violet-500/5 to-transparent p-10"><div className="scale-110">{s.mock}</div></div></Reveal>
            </div>
          </section>
        ))}
        <section className="mx-auto max-w-[1100px] px-5 py-20">
          <h2 className="!mt-0 text-center text-[32px] font-semibold tracking-[-0.03em]">And the details that matter</h2>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {MORE.map(([t, d]) => <div key={t} className="v-card p-5"><h3 className="text-[15px] font-semibold">{t}</h3><p className="mt-1.5 text-[13px] leading-5 text-ink-2">{d}</p></div>)}
          </div>
          <div className="mt-14 text-center"><Link href={cta} className="inline-flex h-12 items-center gap-2 rounded-pill bg-brand px-7 text-[15px] font-semibold !text-white hover:bg-brand-strong">{signedIn ? 'Open dashboard' : 'Get early access'} <ArrowRight size={17} /></Link></div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
