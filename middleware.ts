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
  const PUBLIC = ['/', '/login', '/pricing', '/features', '/early-access', '/how-it-works', '/developers'];
  if (!user && !PUBLIC.includes(p) && !p.startsWith('/features/')) {
    return NextResponse.redirect(new URL('/login', req.url));
  }
  return res;
}

export const config = {
  matcher: ['/((?!api/|unsubscribe/|confirm/|preferences/|f/|p/|survey/|_next/|favicon.ico).*)'],
};
