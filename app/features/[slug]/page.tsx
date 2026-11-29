import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowRight, Check } from 'lucide-react';
import { sessionClient } from '@/lib/supabase';
import { SITE } from '@/lib/site';
import { FEATURES } from '@/lib/features';
import { SiteFooter, SiteHeader } from '@/components/site/header';
import { Reveal } from '@/components/site/reveal';
import { ContactsMock, EmailMock, FlowMock, StatsMock } from '@/components/site/mocks';

const MOCKS = { campaigns: <EmailMock />, automations: <FlowMock />, analytics: <StatsMock />, contacts: <ContactsMock /> } as const;

export function generateStaticParams() { return FEATURES.map((f) => ({ slug: f.slug })); }
export async function generateMetadata(props: { params: Promise<{ slug: string }> }) {
  const params = await props.params;
  const f = FEATURES.find((x) => x.slug === params.slug);
  return f ? { title: `${f.title} — ${SITE.name}`, description: f.lead } : {};
}

export default async function FeaturePage(props: { params: Promise<{ slug: string }> }) {
  const params = await props.params;
  const i = FEATURES.findIndex((x) => x.slug === params.slug);
  if (i < 0) notFound();
  const f = FEATURES[i];
  const next = FEATURES[(i + 1) % FEATURES.length];
  let signedIn = false;
  try { signedIn = !!(await sessionClient().auth.getUser()).data.user; } catch {}
  const cta = signedIn ? '/brands' : '/early-access';
  return (
    <div className="themed min-h-screen">
      <SiteHeader signedIn={signedIn} />
      <main>
        <section className="mx-auto grid max-w-[1100px] items-center gap-12 px-5 py-20 lg:grid-cols-2">
          <Reveal>
            <Link href="/features" className="text-[13px] font-medium">← All features</Link>
            <h1 className="mt-4 !text-[46px] !leading-[1.08] !tracking-[-0.04em]">{f.title}</h1>
            <p className="mt-4 text-[17px] leading-8 text-ink-2">{f.lead}</p>
            <ul className="mt-7 space-y-3 text-[14px]">{f.pts.map((p) => <li key={p} className="flex gap-2.5"><Check size={17} className="mt-0.5 shrink-0 text-success" />{p}</li>)}</ul>
            <div className="mt-9 flex flex-wrap gap-3">
              <Link href={cta} className="inline-flex h-11 items-center gap-2 rounded-pill bg-brand px-6 text-[14px] font-semibold !text-white hover:bg-brand-strong">{signedIn ? 'Open dashboard' : 'Get early access'} <ArrowRight size={16} /></Link>
              <Link href={`/features/${next.slug}`} className="inline-flex h-11 items-center rounded-pill border border-line-strong px-6 text-[14px] font-medium !text-ink-1 hover:bg-surface-2">Next: {next.title}</Link>
            </div>
          </Reveal>
          <Reveal delay={0.1}><div className="rounded-2xl bg-gradient-to-br from-indigo-500/10 via-violet-500/5 to-transparent p-12"><div className="scale-125">{MOCKS[f.slug]}</div></div></Reveal>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
