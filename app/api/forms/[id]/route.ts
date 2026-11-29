import { NextResponse } from 'next/server';
import { admin } from '@/lib/supabase';
import { submitForm, throttled, signupBlocked } from '@/lib/forms';
import { verifyTurnstile } from '@/lib/turnstile';

const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'POST, OPTIONS', 'access-control-allow-headers': 'content-type' };
export const OPTIONS = () => new Response(null, { status: 204, headers: CORS });

// Public endpoint behind every sign-up form. Accepts JSON or a normal HTML form post.
export async function POST(req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const ip = req.headers.get('cf-connecting-ip') ?? req.headers.get('x-forwarded-for') ?? 'unknown';
  if (throttled(ip)) return NextResponse.json({ ok: false, error: 'Too many attempts. Please wait a minute.' }, { status: 429, headers: CORS });
  const ct = req.headers.get('content-type') ?? '';
  const body: Record<string, string> = ct.includes('json') ? await req.json().catch(() => ({})) : Object.fromEntries([...(await req.formData()).entries()].map(([k, v]) => [k, String(v)]));
  const db = admin();
  const { data: form } = await db.from('forms').select('id, brand_id, slug, list_id, tag, success_message, redirect_url, status, consent_text, privacy_url').eq('id', params.id).maybeSingle();
  if (!form) return NextResponse.json({ ok: false, error: 'Form not found.' }, { status: 404, headers: CORS });
  const cleanIp = ip.split(',')[0].trim();
  if (!(await verifyTurnstile(body['cf-turnstile-response'] ?? body.turnstile_token, cleanIp))) return NextResponse.json({ ok: false, error: 'Please complete the check and try again.' }, { status: 400, headers: CORS });
  const blocked = await signupBlocked(db, form.brand_id, cleanIp);
  if (blocked) return NextResponse.json({ ok: false, error: blocked }, { status: 429, headers: CORS });
  const r = await submitForm(db, form, body, { ip: ip.split(',')[0].trim(), ua: req.headers.get('user-agent') ?? undefined, url: req.headers.get('origin') ?? req.headers.get('referer') ?? undefined, source: body.source, consent: body.consent_text });
  return NextResponse.json({ ...r, message: r.ok ? ('pending' in r && r.pending ? 'Almost there! Check your email to confirm.' : form.success_message) : undefined }, { status: r.ok ? 200 : 400, headers: CORS });
}
