import { NextResponse } from 'next/server';
import { admin, sessionClient } from '@/lib/supabase';

// Returning from "Sign in with Google". Only people who already belong to a brand may get in:
// a stranger who completes Google sign-in is signed out and the account Google just created is removed.
export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get('code');
  const s = sessionClient();
  if (!code || (await s.auth.exchangeCodeForSession(code)).error) return NextResponse.redirect(new URL('/login?error=sso', url.origin));
  const { data: { user } } = await s.auth.getUser();
  if (!user) return NextResponse.redirect(new URL('/login?error=sso', url.origin));
  const db = admin();
  const { count } = await db.from('brand_members').select('user_id', { count: 'exact', head: true }).eq('user_id', user.id);
  if (!count) {
    const fresh = Date.now() - new Date(user.created_at).getTime() < 10 * 60e3;
    await s.auth.signOut();
    if (fresh) await db.auth.admin.deleteUser(user.id); // only if it was created by this very attempt
    return NextResponse.redirect(new URL('/login?error=notinvited', url.origin));
  }
  const { data: aal } = await s.auth.mfa.getAuthenticatorAssuranceLevel();
  return NextResponse.redirect(new URL(aal?.nextLevel === 'aal2' && aal.currentLevel !== 'aal2' ? '/login/mfa' : '/brands', url.origin));
}
