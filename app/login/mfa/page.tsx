import { verifyLoginMfa } from '@/app/account-actions';

export default function LoginMfa({ searchParams }: { searchParams: { error?: string } }) {
  return (
    <main className="mx-auto max-w-sm p-6" style={{ paddingTop: '15vh' }}>
      <h1>Two-factor code</h1>
      <p className="muted">Open your authenticator app and enter the 6-digit code.</p>
      <form action={verifyLoginMfa} className="stack">
        <input name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="123456" autoFocus required />
        {searchParams.error && <span className="err">That code is not right.</span>}
        <button>Verify</button>
      </form>
    </main>
  );
}
