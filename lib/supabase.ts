import { createClient } from '@supabase/supabase-js';
import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { env, optionalEnv } from './env';

// Service-role client: server-only, bypasses RLS. Used by the public API
// (authenticated by brand API key) and webhooks. Never import in client code.
// Bolt refuses secret names starting with SUPABASE_, so MAILFECT_SERVICE_ROLE_KEY
// is accepted too (SUPABASE_SERVICE_ROLE_KEY still works on other hosts).
export function admin() {
  const serviceKey = optionalEnv('MAILFECT_SERVICE_ROLE_KEY') ?? optionalEnv('SUPABASE_SERVICE_ROLE_KEY');
  if (!serviceKey) throw new Error('Missing setting: MAILFECT_SERVICE_ROLE_KEY');
  return createClient(env('NEXT_PUBLIC_SUPABASE_URL'), serviceKey, { auth: { persistSession: false } });
}

// Session client for the dashboard: acts as the signed-in user, RLS applies.
export function sessionClient() {
  // Calling cookies() here (not awaiting yet) marks the page dynamic, as before.
  const jar = cookies();
  return createServerClient(
    env('NEXT_PUBLIC_SUPABASE_URL'),
    env('NEXT_PUBLIC_SUPABASE_ANON_KEY'),
    {
      cookies: {
        getAll: async () => (await jar).getAll(),
        setAll: async (list: { name: string; value: string; options: CookieOptions }[]) => {
          try {
            const store = await jar;
            list.forEach(({ name, value, options }) => store.set(name, value, options));
          } catch {
            /* called from a Server Component; middleware refreshes the session */
          }
        },
      },
    }
  );
}
