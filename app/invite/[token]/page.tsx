import { admin, sessionClient } from '@/lib/supabase';
import { hashKey } from '@/lib/tokens';
import { acceptInvite } from '@/app/team-actions';

const MSG: Record<string, string> = {
  invalid: 'This invitation is no longer valid.', wrong_user: 'You are signed in as someone else. Sign out, then open this link again.',
  short: 'Choose a password of at least 10 characters.', exists: 'An account with this email already exists. Sign in first, then open this link again.', signin: 'Account created, but sign-in failed. Try signing in.',
};

export default async function Invite(
  props: { params: Promise<{ token: string }>; searchParams: Promise<{ err?: string }> }
) {
  const searchParams = await props.searchParams;
  const params = await props.params;
  const { data: inv } = await admin().from('brand_invites').select('email, role, brand_id').eq('token_hash', hashKey(params.token)).is('accepted_at', null).gt('expires_at', new Date().toISOString()).maybeSingle();
  const wrap = (c: React.ReactNode) => <main className="mx-auto max-w-md p-6" style={{ paddingTop: '12vh' }}>{c}</main>;
  if (!inv) return wrap(<><h1>Invitation not valid</h1><p className="muted">It may have expired or already been used. Ask for a new one.</p></>);
  const { data: brand } = await admin().from('brands').select('name').eq('id', inv.brand_id).single();
  const { data: { user } } = await sessionClient().auth.getUser();
  return wrap(
    <>
      <h1>Join {brand?.name}</h1>
      <p className="muted">You were invited as <b>{inv.role}</b> ({inv.email}).</p>
      {searchParams.err && <p className="err">{MSG[searchParams.err] ?? 'Something went wrong.'}</p>}
      <form action={acceptInvite.bind(null, params.token)} className="card stack">
        {!user && <input name="password" type="password" minLength={10} placeholder="Choose a password (10+ characters)" autoComplete="new-password" required />}
        <button>{user ? 'Accept invitation' : 'Create account and join'}</button>
      </form>
    </>
  );
}
