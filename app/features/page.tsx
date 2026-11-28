import Link from 'next/link';
import { ArrowRight, BarChart3, Send, Users, Workflow } from 'lucide-react';
import { sessionClient } from '@/lib/supabase';
import { SITE } from '@/lib/site';
import { FEATURES } from '@/lib/features';
import { SiteFooter, SiteHeader } from '@/components/site/header';
import { Reveal } from '@/components/site/reveal';

export const metadata = { title: `Features — ${SITE.name}`, description: 'Campaigns, automations, analytics and contacts, for every brand you run.' };
const ICONS = { campaigns: Send, automations: Workflow, analytics: BarChart3, contacts: Users } as const;

export default async function Features() {
  let signedIn = false;
  try { signedIn = !!(await sessionClient().auth.getUser()).data.user; } catch {}
  return (
    <div className="themed min-h-screen">
      <SiteHeader signedIn={signedIn} />
      <main className="mx-auto max-w-[1100px] px-5 py-20">
        <Reveal className="mx-auto max-w-2xl text-center"><h1 className="!text-[46px] !leading-[1.08] !tracking-[-0.04em]">Everything you need to reach your audience</h1>
          <p className="mt-5 text-[17px] leading-8 text-ink-2">Pick a feature to see how it works.</p></Reveal>
        <div className="mt-14 grid gap-5 md:grid-cols-2">
          {FEATURES.map((f, i) => { const Icon = ICONS[f.slug]; return (
            <Reveal key={f.slug} delay={(i % 2) * 0.08}>
              <Link href={`/features/${f.slug}`} className="v-card group block h-full !rounded-xl p-7 !text-ink-1 transition-colors hover:!border-brand">
                <span className="grid h-12 w-12 place-items-center rounded-lg bg-brand-soft text-brand"><Icon size={22} /></span>
                <h2 className="!mb-0 !mt-5 text-[24px] font-semibold tracking-[-0.02em]">{f.title}</h2>
                <p className="mt-2 text-[14px] leading-6 text-ink-2">{f.lead}</p>
                <span className="mt-5 inline-flex items-center gap-1.5 text-[13px] font-semibold text-brand">Learn more <ArrowRight size={15} className="transition-transform group-hover:translate-x-1" /></span>
              </Link>
            </Reveal>); })}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
