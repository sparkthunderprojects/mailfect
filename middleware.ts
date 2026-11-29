import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { env, optionalEnv } from './lib/env';

// Refreshes the Supabase session cookie and keeps the dashboard private.
// The public API, webhooks and unsubscribe pages are excluded by the matcher.
// Paths that never need a login. The matcher used to leave these out; the
// check now lives here so the fan-facing address can be locked down too.
const OPEN_PREFIX = ['/api/', '/unsubscribe/', '/confirm/', '/preferences/', '/f/', '/p/', '/c/', '/survey/', '/_next/', '/icons/', '/brand/'];
const OPEN_EXACT = ['/sw.js', '/manifest.webmanifest', '/favicon.ico'];
// Only what fans see is served on the fan-facing address: confirmation,
// unsubscribe and preference pages, public forms, hosted pages and the form
// endpoints. The dashboard, login and every other API route are not.
const FAN_PREFIX = ['/unsubscribe/', '/confirm/', '/preferences/', '/f/', '/p/', '/c/', '/survey/', '/_next/', '/icons/', '/brand/', '/api/forms/', '/api/embed/', '/api/surveys/'];

export async function middleware(req: NextRequest) {
  const p0 = req.nextUrl.pathname;
  const app = optionalEnv('NEXT_PUBLIC_APP_URL');
  let fanHost = '';
  try { fanHost = app ? new URL(app).host : ''; } catch { /* ignore */ }
  const host = req.headers.get('host') ?? '';
  const isFan = !!fanHost && host === fanHost && !host.endsWith('.workers.dev');
  if (isFan) {
    const ok = FAN_PREFIX.some((x) => p0.startsWith(x)) || OPEN_EXACT.includes(p0);
    return ok ? NextResponse.next() : new NextResponse('Not found', { status: 404 });
  }
  if (OPEN_PREFIX.some((x) => p0.startsWith(x)) || OPEN_EXACT.includes(p0)) return NextResponse.next();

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
  matcher: ['/((?!_next/static|_next/image).*)'],
};
