import Link from 'next/link';
import { SITE } from '@/lib/site';
import { ThemeToggle } from '../theme-toggle';

export function SiteHeader({ signedIn }: { signedIn: boolean }) {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-canvas">
      <div className="mx-auto flex h-16 max-w-[1120px] items-center gap-6 px-5">
        <Link href="/" className="flex items-center gap-2.5 !text-ink-1">
          <span className="v-brand-gradient grid h-8 w-8 place-items-center rounded-md text-[14px] font-bold text-white">{SITE.initial}</span>
          <span className="text-[17px] font-semibold tracking-[-0.02em]">{SITE.name}</span>
        </Link>
        <nav className="hidden gap-5 text-[13px] font-medium sm:flex">
          <Link href="/#features" className="!text-ink-2 hover:!text-ink-1">Features</Link>
          <Link href="/pricing" className="!text-ink-2 hover:!text-ink-1">Pricing</Link>
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <ThemeToggle />
          <Link href={signedIn ? '/brands' : '/login'} className="inline-flex h-9 items-center rounded-md bg-brand px-4 text-[13px] font-medium !text-white hover:bg-brand-strong">
            {signedIn ? 'Open dashboard' : 'Sign in'}
          </Link>
        </div>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-line">
      <div className="mx-auto flex max-w-[1120px] flex-wrap items-center justify-between gap-3 px-5 py-8 text-[13px] text-ink-2">
        <span>© {new Date().getFullYear()} {SITE.name}</span>
        <span className="flex gap-5"><Link href="/pricing" className="!text-ink-2">Pricing</Link><Link href="/login" className="!text-ink-2">Sign in</Link></span>
      </div>
    </footer>
  );
}
