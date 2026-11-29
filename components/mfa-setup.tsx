'use client';
import { useFormState } from 'react-dom';
import { startMfa, finishMfa, type EnrollState } from '@/app/account-actions';

export function MfaSetup() {
  const [s1, start] = useFormState(startMfa, {} as EnrollState);
  const [s2, finish] = useFormState(finishMfa, s1);
  const st = s2.factorId ? s2 : s1;
  if (s2.done) return <p className="ok">Two-factor authentication is on. You'll be asked for a code each time you sign in. <a href="/account">Refresh</a></p>;
  if (!st.factorId) return <form action={start} className="stack">{st.error && <p className="err">{st.error}</p>}<button>Set up authenticator app</button></form>;
  return (
    <form action={finish} className="stack">
      <p className="small">1. Scan this with an authenticator app (Google Authenticator, 1Password, Authy…).</p>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={st.qr} alt="Authenticator QR code" width={180} height={180} style={{ background: '#fff', padding: 8 }} />
      <p className="muted small">Can't scan? Enter this key: <code>{st.secret}</code></p>
      <p className="small">2. Enter the 6-digit code it shows.</p>
      <input name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="123456" required />
      {st.error && <p className="err">{st.error}</p>}
      <button>Turn on</button>
    </form>
  );
}
