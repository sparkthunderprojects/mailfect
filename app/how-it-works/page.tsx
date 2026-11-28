import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { sessionClient } from '@/lib/supabase';
import { SITE } from '@/lib/site';
import { SiteFooter, SiteHeader } from '@/components/site/header';
import { Reveal } from '@/components/site/reveal';

export const metadata = { title: `How it works — ${SITE.name}`, description: 'Up and sending in three steps.' };
const STEPS = [
  ['Add your brand', 'Create a brand, set the sender name and postal address, and verify your domain so mail comes from you. Each brand keeps its own audience, templates and reports.'],
  ['Bring your audience', 'Import a CSV with a consent confirmation, or let your website add people automatically through the API when they sign up.'],
  ['Send and learn', 'Launch a campaign or switch on an automation, then watch delivery, opens and clicks arrive on your dashboard.'],
];

export default async function HowItWorks() {
  let signedIn = false;
  try { signedIn = !!(await sessionClient().auth.getUser()).data.user; } catch {}
  return (
    <div className="themed min-h-screen">
      <SiteHeader signedIn={signedIn} />
      <main className="mx-auto max-w-[900px] px-5 py-20">
        <Reveal className="text-center"><h1 className="!text-[46px] !leading-[1.08] !tracking-[-0.04em]">Up and sending in three steps</h1></Reveal>
        <div className="mt-14 space-y-5">
          {STEPS.map(([t, d], i) => (
            <Reveal key={t} delay={i * 0.06}><div className="v-card flex gap-6 !rounded-xl p-7"><span className="v-brand-gradient grid h-12 w-12 shrink-0 place-items-center rounded-full text-[18px] font-semibold text-white">{i + 1}</span><div><h2 className="!m-0 text-[22px] font-semibold tracking-[-0.02em]">{t}</h2><p className="mt-2 text-[15px] leading-7 text-ink-2">{d}</p></div></div></Reveal>
          ))}
        </div>
        <div className="mt-12 text-center"><Link href={signedIn ? '/brands' : '/early-access'} className="inline-flex h-12 items-center gap-2 rounded-pill bg-brand px-7 text-[15px] font-semibold !text-white hover:bg-brand-strong">{signedIn ? 'Open dashboard' : 'Get early access'} <ArrowRight size={17} /></Link></div>
      </main>
      <SiteFooter />
    </div>
  );
}
