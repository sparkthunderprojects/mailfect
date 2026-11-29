import { redirect } from 'next/navigation';
import { Mail, BarChart3, ShieldCheck } from 'lucide-react';
import { sessionClient } from '@/lib/supabase';
import { headers } from 'next/headers';

async function login(form: FormData) {
  'use server';
  const { error } = await sessionClient().auth.signInWithPassword({
    email: String(form.get('email') ?? '').trim(),
    password: String(form.get('password') ?? ''),
  });
  if (error) redirect('/login?error=1');
  const { data: aal } = await sessionClient().auth.mfa.getAuthenticatorAssuranceLevel();
  if (aal?.nextLevel === 'aal2' && aal.currentLevel !== 'aal2') redirect('/login/mfa');
  redirect('/brands');
}

async function google() {
  'use server';
  const h = await headers();
  const origin = (process.env['NEXT_PUBLIC_APP_URL'] ?? `https://${h.get('host')}`).replace(/\/$/, '');
  const { data } = await sessionClient().auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${origin}/auth/callback`, skipBrowserRedirect: true } });
  redirect(data?.url ?? '/login?error=sso');
}

export default async function LoginPage(props: { searchParams: Promise<{ error?: string }> }) {
  const searchParams = await props.searchParams;
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="v-aurora hidden flex-col justify-between bg-[#090B11] p-12 text-white lg:flex">
        <div className="relative z-10 flex items-center gap-2.5"><span className="v-brand-gradient grid h-9 w-9 place-items-center rounded-md font-bold">M</span><span className="text-[18px] font-semibold tracking-[-0.02em]">Mailfect</span></div>
        <div className="relative z-10 max-w-md space-y-8">
          <h2 className="!m-0 text-[34px] font-semibold leading-[1.15] tracking-[-0.03em] !text-white">One email platform for every brand you run.</h2>
          <ul className="space-y-4 text-[14px] text-white/75">
            <li className="flex gap-3"><Mail size={18} className="mt-0.5 shrink-0" /> Campaigns, automations and welcome emails in one place.</li>
            <li className="flex gap-3"><BarChart3 size={18} className="mt-0.5 shrink-0" /> Delivery, opens and clicks tracked per campaign.</li>
            <li className="flex gap-3"><ShieldCheck size={18} className="mt-0.5 shrink-0" /> Consent-first sending with one-click unsubscribe.</li>
          </ul>
        </div>
        <div className="relative z-10 text-[12px] text-white/40">© Mailfect</div>
      </div>
      <div className="grid place-items-center p-6">
        <div className="w-full max-w-[380px]">
          <h1>Welcome back</h1>
          <p className="mb-6 mt-1 text-[13px] text-ink-2">Sign in to manage your brands.</p>
          <form action={login} className="stack">
            <label className="grid gap-1.5 text-[12px] font-medium text-ink-2">Email<input name="email" type="email" required autoComplete="email" placeholder="you@company.com" /></label>
            <label className="grid gap-1.5 text-[12px] font-medium text-ink-2">Password<input name="password" type="password" required autoComplete="current-password" placeholder="••••••••" /></label>
            {searchParams.error === 'notinvited' ? <span className="err text-[13px]">That Google account is not invited to any brand. Ask an admin for an invitation.</span>
              : searchParams.error === 'sso' ? <span className="err text-[13px]">Google sign-in did not complete. Try again.</span>
              : searchParams.error && <span className="err text-[13px]">Email or password is incorrect.</span>}
            <button className="!h-10">Sign in</button>
          </form>
          {process.env['GOOGLE_LOGIN_ENABLED'] === '1' && <form action={google} className="mt-3"><button className="ghost !h-10 w-full">Sign in with Google</button></form>}
        </div>
      </div>
    </div>
  );
}
