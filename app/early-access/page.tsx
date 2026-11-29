import Link from 'next/link';
import { Check } from 'lucide-react';
import { sessionClient } from '@/lib/supabase';
import { SITE } from '@/lib/site';
import { SiteFooter, SiteHeader } from '@/components/site/header';
import { SubmitButton } from '@/components/submit-button';
import { redirect } from 'next/navigation';

export const metadata = { title: `Get early access — ${SITE.name}` };

async function join(form: FormData) {
  'use server';
  const email = String(form.get('email') ?? '').trim().toLowerCase();
  const name = String(form.get('name') ?? '').trim().slice(0, 120) || null;
  const use_case = String(form.get('use_case') ?? '').trim().slice(0, 1000) || null;
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.length > 254) redirect('/early-access?error=1');
  const { error } = await sessionClient().from('waitlist').insert({ email, name, use_case });
  if (error && error.code !== '23505') redirect('/early-access?error=1'); // duplicate = already on the list
  redirect('/early-access?joined=1');
}

export default async function EarlyAccess(props: { searchParams: Promise<{ joined?: string; error?: string }> }) {
  const searchParams = await props.searchParams;
  let signedIn = false;
  try { signedIn = !!(await sessionClient().auth.getUser()).data.user; } catch {}
  return (
    <div className="themed min-h-screen">
      <SiteHeader signedIn={signedIn} />
      <main className="mx-auto grid max-w-[1100px] gap-14 px-5 py-20 lg:grid-cols-2 lg:items-center">
        <div>
          <h1 className="!text-[42px] !leading-[1.1] !tracking-[-0.035em]">Get early access to {SITE.name}</h1>
          <p className="mt-4 text-[16px] leading-7 text-ink-2">We're letting people in a few at a time so every account gets a properly set up sending domain. Tell us what you'll send and we'll be in touch.</p>
          <ul className="mt-6 space-y-3 text-[14px]">
            {['Campaigns, automations and analytics', 'Unlimited brands under one login', 'Your own verified sending domain'].map((t) => <li key={t} className="flex gap-2.5"><Check size={17} className="mt-0.5 shrink-0 text-success" />{t}</li>)}
          </ul>
          <p className="mt-8 text-[13px] text-ink-2">Already have an account? <Link href="/login">Log in</Link></p>
        </div>
        <div className="v-card !rounded-xl p-7">
          {searchParams.joined ? (
            <div className="py-8 text-center"><span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-brand-soft text-success"><Check size={24} /></span><h2 className="!mt-4 text-[20px]">You're on the list</h2><p className="mt-2 text-[14px] text-ink-2">Thanks, we'll email you when your spot is ready.</p></div>
          ) : (
            <form action={join} className="stack">
              <label className="grid gap-1.5 text-[12px] font-medium text-ink-2">Email<input name="email" type="email" required placeholder="you@company.com" /></label>
              <label className="grid gap-1.5 text-[12px] font-medium text-ink-2">Name (optional)<input name="name" maxLength={120} /></label>
              <label className="grid gap-1.5 text-[12px] font-medium text-ink-2">What will you send? (optional)<textarea name="use_case" maxLength={1000} className="!min-h-[100px] !font-sans !text-[13px]" placeholder="Newsletters, welcome emails, product updates…" /></label>
              {searchParams.error && <span className="err text-[13px]">Please enter a valid email address.</span>}
              <SubmitButton pending="Sending…" className="!h-11">Request early access</SubmitButton>
            </form>
          )}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
