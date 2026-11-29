import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { env } from './lib/env';

// Refreshes the Supabase session cookie and keeps the dashboard private.
// The public API, webhooks and unsubscribe pages are excluded by the matcher.
export async function middleware(req: NextRequest) {
  let res = NextResponse.next({ request: req });
  const supabase = createServerClient(
    env('NEXT_PUBLIC_SUPABASE_URL'),
    env('NEXT_PUBLIC_SUPABASE_ANON_KEY'),
    {
      cookies: {
        getAll: () => req.cookies.getAll(),
        setAll: (list: { name: string; value: string; options: CookieOptions }[]) => {
          list.forEach(({ name, value }) => req.cookies.set(name, value));
          res = NextResponse.next({ request: req });
          list.forEach(({ name, value, options }) => res.cookies.set(name, value, options));
        },
      },
    }
  );
  const { data: { user } } = await supabase.auth.getUser();
  const p = req.nextUrl.pathname;
  const PUBLIC = ['/', '/login', '/pricing', '/features', '/early-access', '/how-it-works', '/developers', '/help'];
  const open = PUBLIC.includes(p) || p.startsWith('/features/') || p.startsWith('/help/') || p.startsWith('/invite/') || p.startsWith('/auth/');
  if (!user && !open) {
    return NextResponse.redirect(new URL('/login', req.url));
  }
  // Signed in with a password but the account has 2FA: finish the second step before anything private.
  if (user && !open && p !== '/login/mfa') {
    const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (aal?.nextLevel === 'aal2' && aal.currentLevel !== 'aal2') return NextResponse.redirect(new URL('/login/mfa', req.url));
  }
  return res;
}

export const config = {
  matcher: ['/((?!api/|unsubscribe/|confirm/|preferences/|f/|p/|c/|survey/|_next/|icons/|brand/|sw.js|manifest.webmanifest|favicon.ico).*)'],
};
