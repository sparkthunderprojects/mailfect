import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

// Reports which settings the running app can see. Booleans only, never values.
export async function GET() {
  const has = (k: string) => Boolean(process.env[k]);
  return NextResponse.json({
    build: 'service-key-rename',
    env: {
      NEXT_PUBLIC_SUPABASE_URL: has('NEXT_PUBLIC_SUPABASE_URL'),
      NEXT_PUBLIC_SUPABASE_ANON_KEY: has('NEXT_PUBLIC_SUPABASE_ANON_KEY'),
      MAILFECT_SERVICE_ROLE_KEY: has('MAILFECT_SERVICE_ROLE_KEY'),
      SUPABASE_SERVICE_ROLE_KEY: has('SUPABASE_SERVICE_ROLE_KEY'),
      RESEND_API_KEY: has('RESEND_API_KEY'),
      UNSUBSCRIBE_SECRET: has('UNSUBSCRIBE_SECRET'),
      NEXT_PUBLIC_APP_URL: has('NEXT_PUBLIC_APP_URL'),
    },
  });
}
