import Link from 'next/link';
import { sessionClient } from '@/lib/supabase';
import { changePassword, disableMfa } from '@/app/account-actions';
import { MfaSetup } from '@/components/mfa-setup';

export default async function Account(props: { searchParams: Promise<{ err?: string; saved?: string }> }) {
  const searchParams = await props.searchParams;
  const s = sessionClient();
  const { data: { user } } = await s.auth.getUser();
  const { data: f } = await s.auth.mfa.listFactors();
  const factor = f?.totp?.[0];
  return (
    <main className="mx-auto max-w-xl p-6">
      <Link href="/brands" className="muted">← Brands</Link>
      <h1>Account & security</h1>
      <p className="muted">{user?.email}</p>
      {searchParams.err && <p className="err">{searchParams.err}</p>}
      {searchParams.saved === 'password' && <p className="ok">Password changed.</p>}
      {searchParams.saved === 'mfa_off' && <p className="ok">Two-factor authentication turned off.</p>}

      <h2>Change password</h2>
      <form action={changePassword} className="card stack">
        <input name="password" type="password" minLength={10} placeholder="New password (10+ characters)" autoComplete="new-password" required />
        <input name="confirm" type="password" minLength={10} placeholder="Repeat new password" autoComplete="new-password" required />
        <button>Change password</button>
      </form>

      <h2>Two-factor authentication</h2>
      <div className="card stack">
        {factor ? (
          <>
            <p className="ok">On (authenticator app).</p>
            <form action={disableMfa.bind(null, factor.id)} className="stack">
              <input name="code" inputMode="numeric" maxLength={6} placeholder="Current 6-digit code to turn it off" required />
              <button className="ghost">Turn off</button>
            </form>
          </>
        ) : <MfaSetup />}
      </div>
    </main>
  );
}
