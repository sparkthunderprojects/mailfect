import Link from 'next/link';
import { SITE } from '@/lib/site';
import { ThemeToggle } from '../theme-toggle';
import { FEATURES } from '@/lib/features';
import { ChevronDown } from 'lucide-react';

export function SiteHeader({ signedIn }: { signedIn: boolean }) {
  return (
    <header className="sticky top-0 z-30">
      <div className="bg-[#090B11] px-4 py-2 text-center text-[12px] text-white/80">
        Email for every brand you run. <Link href={signedIn ? '/brands' : '/early-access'} className="font-medium !text-white underline underline-offset-2">Get started</Link>
      </div>
      <div className="border-b border-line bg-canvas">
        <div className="mx-auto flex h-16 max-w-[1200px] items-center gap-8 px-5">
          <Link href="/" className="flex items-center gap-2.5 !text-ink-1">
            <span className="v-brand-gradient grid h-8 w-8 place-items-center rounded-md text-[14px] font-bold text-white">{SITE.initial}</span>
            <span className="text-[18px] font-semibold tracking-[-0.02em]">{SITE.name}</span>
          </Link>
          <nav className="hidden items-center gap-6 text-[14px] font-medium md:flex">
            <div className="group relative">
              <Link href="/features" className="flex items-center gap-1 py-5 !text-ink-1 hover:!text-brand">Features <ChevronDown size={14} className="transition-transform group-hover:rotate-180" /></Link>
              <div className="invisible absolute left-0 top-full w-[340px] translate-y-1 rounded-xl border border-line bg-surface p-2 opacity-0 shadow-pop transition-all group-hover:visible group-hover:translate-y-0 group-hover:opacity-100">
                {FEATURES.map((f) => (
                  <Link key={f.slug} href={`/features/${f.slug}`} className="block rounded-lg px-3 py-2.5 hover:bg-surface-2">
                    <span className="block text-[14px] font-semibold !text-ink-1">{f.title}</span>
                    <span className="block text-[12px] font-normal !text-ink-2">{f.short}</span>
                  </Link>
                ))}
              </div>
            </div>
            <Link href="/how-it-works" className="!text-ink-1 hover:!text-brand">How it works</Link>
            <Link href="/developers" className="!text-ink-1 hover:!text-brand">Developers</Link>
            <Link href="/pricing" className="!text-ink-1 hover:!text-brand">Pricing</Link>
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <ThemeToggle />
            <Link href="/login" className="hidden h-10 items-center rounded-pill border border-line-strong px-5 text-[13px] font-semibold !text-ink-1 hover:bg-surface-2 sm:inline-flex">{signedIn ? 'Dashboard' : 'Log in'}</Link>
            <Link href={signedIn ? '/brands' : '/early-access'} className="inline-flex h-10 items-center rounded-pill bg-brand px-5 text-[13px] font-semibold !text-white hover:bg-brand-strong">{signedIn ? 'Open app' : 'Get started'}</Link>
          </div>
        </div>
      </div>
    </header>
  );
}

const COLS = [
  ['Product', [['Features', '/features'], ['Campaigns', '/features/campaigns'], ['Automations', '/features/automations'], ['Analytics', '/features/analytics'], ['Contacts', '/features/contacts'], ['How it works', '/how-it-works'], ['Pricing', '/pricing']]],
  ['Developers', [['API', '/developers']]],
  ['Account', [['Log in', '/login']]],
] as const;

export function SiteFooter() {
  return (
    <footer className="border-t border-line bg-surface">
      <div className="mx-auto grid max-w-[1200px] gap-10 px-5 py-14 md:grid-cols-[1.5fr_repeat(3,1fr)]">
        <div>
          <div className="flex items-center gap-2.5"><span className="v-brand-gradient grid h-8 w-8 place-items-center rounded-md text-[14px] font-bold text-white">{SITE.initial}</span><span className="text-[18px] font-semibold">{SITE.name}</span></div>
          <p className="mt-3 max-w-xs text-[13px] leading-5 text-ink-2">{SITE.tagline}.</p>
        </div>
        {COLS.map(([h, links]) => (
          <div key={h}><div className="v-label">{h}</div><ul className="mt-3 space-y-2">{links.map(([l, href]) => <li key={l}><Link href={href} className="text-[13px] !text-ink-2 hover:!text-brand">{l}</Link></li>)}</ul></div>
        ))}
      </div>
      <div className="border-t border-line"><div className="mx-auto max-w-[1200px] px-5 py-5 text-[12px] text-ink-3">© {new Date().getFullYear()} {SITE.name}. All rights reserved.</div></div>
    </footer>
  );
}
