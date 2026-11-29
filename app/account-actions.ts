'use server';
import { redirect } from 'next/navigation';
import { sessionClient } from '@/lib/supabase';

export async function changePassword(form: FormData) {
  const s = sessionClient();
  const { data: { user } } = await s.auth.getUser();
  if (!user) redirect('/login');
  const pw = String(form.get('password') ?? ''), pw2 = String(form.get('confirm') ?? '');
  if (pw.length < 10) redirect('/account?err=' + encodeURIComponent('Use at least 10 characters.'));
  if (pw !== pw2) redirect('/account?err=' + encodeURIComponent('The two passwords do not match.'));
  const { error } = await s.auth.updateUser({ password: pw });
  redirect(error ? '/account?err=' + encodeURIComponent(error.message) : '/account?saved=password');
}

export type EnrollState = { factorId?: string; qr?: string; secret?: string; error?: string; done?: boolean };

// Step 1: create a TOTP factor and show its QR code. Old unfinished attempts are cleared first.
export async function startMfa(_prev: EnrollState): Promise<EnrollState> {
  const s = sessionClient();
  const { data: list } = await s.auth.mfa.listFactors();
  for (const f of list?.all ?? []) if (f.status === 'unverified') await s.auth.mfa.unenroll({ factorId: f.id });
  const { data, error } = await s.auth.mfa.enroll({ factorType: 'totp', friendlyName: `Authenticator ${new Date().toISOString().slice(0, 10)}` });
  if (error || !data) return { error: error?.message ?? 'Could not start setup.' };
  return { factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret };
}

// Step 2: the 6-digit code from the authenticator app proves the factor works.
export async function finishMfa(prev: EnrollState, form: FormData): Promise<EnrollState> {
  const code = String(form.get('code') ?? '').replace(/\s/g, '');
  if (!prev.factorId || !/^\d{6}$/.test(code)) return { ...prev, error: 'Enter the 6-digit code.' };
  const { error } = await sessionClient().auth.mfa.challengeAndVerify({ factorId: prev.factorId, code });
  return error ? { ...prev, error: 'That code is not right. Try the current one.' } : { done: true };
}

export async function disableMfa(factorId: string, form: FormData) {
  const s = sessionClient();
  const code = String(form.get('code') ?? '').replace(/\s/g, '');
  // Turning 2FA off needs a fresh code, so a stolen session alone cannot remove it.
  const v = await s.auth.mfa.challengeAndVerify({ factorId, code });
  if (v.error) redirect('/account?err=' + encodeURIComponent('That code is not right.'));
  const { error } = await s.auth.mfa.unenroll({ factorId });
  redirect(error ? '/account?err=' + encodeURIComponent(error.message) : '/account?saved=mfa_off');
}

export async function verifyLoginMfa(form: FormData) {
  const s = sessionClient();
  const { data: list } = await s.auth.mfa.listFactors();
  const f = list?.totp?.[0];
  if (!f) redirect('/brands');
  const { error } = await s.auth.mfa.challengeAndVerify({ factorId: f!.id, code: String(form.get('code') ?? '').replace(/\s/g, '') });
  redirect(error ? '/login/mfa?error=1' : '/brands');
}
