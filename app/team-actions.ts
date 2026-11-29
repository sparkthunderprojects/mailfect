'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { randomBytes } from 'crypto';
import { admin, sessionClient } from '@/lib/supabase';
import { requireMember, audit, type Role } from '@/lib/auth';
import { hashKey } from '@/lib/tokens';
import { resend, appBase } from '@/lib/send';

const ROLES: Role[] = ['admin', 'editor', 'viewer'];
const back = (slug: string, q = '') => `/b/${slug}/team${q}`;
const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export async function inviteMember(brandId: string, slug: string, form: FormData) {
  const user = await requireMember(brandId, { role: 'admin' });
  const email = String(form.get('email') ?? '').trim().toLowerCase();
  const role = String(form.get('role')) as Role;
  if (!EMAIL_RE.test(email) || !ROLES.includes(role)) redirect(back(slug, `?err=${encodeURIComponent('Enter a valid email and role.')}`));
  const db = admin();
  const token = randomBytes(24).toString('base64url');
  await db.from('brand_invites').delete().eq('brand_id', brandId).eq('email', email).is('accepted_at', null); // one open invite per person
  const { error } = await db.from('brand_invites').insert({ brand_id: brandId, email, role, token_hash: hashKey(token), invited_by: user.id });
  if (error) redirect(back(slug, `?err=${encodeURIComponent(error.message)}`));
  const link = `${appBase()}/invite/${token}`;
  let mailed = false;
  if (form.get('send_email') === 'on') {
    const { data: b } = await db.from('brands').select('name, from_name, from_email').eq('id', brandId).single();
    if (b) {
      const html = `<div style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px"><h2>You're invited to ${b.name} on Sparkcampaign</h2><p>${user.email} invited you as <b>${role}</b>.</p><p><a href="${link}" style="display:inline-block;background:#111;color:#fff;padding:12px 22px;border-radius:6px;text-decoration:none">Accept invitation</a></p><p style="color:#777;font-size:12px">The link works once and expires in 7 days.</p></div>`;
      const r = await resend().emails.send({ from: `${b.from_name} <${b.from_email}>`, to: email, subject: `You're invited to ${b.name}`, html });
      mailed = !r.error;
    }
  }
  await audit(brandId, user, 'team.invite', { email, role, emailed: mailed });
  revalidatePath(back(slug));
  redirect(back(slug, `?link=${encodeURIComponent(link)}&mailed=${mailed ? 1 : 0}`));
}

export async function revokeInvite(brandId: string, slug: string, id: string) {
  await requireMember(brandId, { role: 'admin', audit: 'team.invite_revoke', detail: { id } });
  await admin().from('brand_invites').delete().eq('id', id).eq('brand_id', brandId);
  revalidatePath(back(slug));
  redirect(back(slug));
}

async function adminCount(brandId: string) {
  const { count } = await admin().from('brand_members').select('user_id', { count: 'exact', head: true }).eq('brand_id', brandId).eq('role', 'admin');
  return count ?? 0;
}

export async function changeRole(brandId: string, slug: string, userId: string, form: FormData) {
  const me = await requireMember(brandId, { role: 'admin' });
  const role = String(form.get('role')) as Role;
  if (!ROLES.includes(role)) redirect(back(slug));
  const db = admin();
  const { data: cur } = await db.from('brand_members').select('role').eq('brand_id', brandId).eq('user_id', userId).maybeSingle();
  if (cur?.role === 'admin' && role !== 'admin' && (await adminCount(brandId)) <= 1) redirect(back(slug, `?err=${encodeURIComponent('A brand needs at least one admin.')}`));
  await db.from('brand_members').update({ role }).eq('brand_id', brandId).eq('user_id', userId);
  await audit(brandId, me, 'team.role', { user_id: userId, role });
  revalidatePath(back(slug));
  redirect(back(slug, '?saved=1'));
}

export async function removeMember(brandId: string, slug: string, userId: string) {
  const me = await requireMember(brandId, { role: 'admin' });
  const db = admin();
  const { data: cur } = await db.from('brand_members').select('role').eq('brand_id', brandId).eq('user_id', userId).maybeSingle();
  if (cur?.role === 'admin' && (await adminCount(brandId)) <= 1) redirect(back(slug, `?err=${encodeURIComponent('A brand needs at least one admin.')}`));
  await db.from('brand_members').delete().eq('brand_id', brandId).eq('user_id', userId);
  await audit(brandId, me, 'team.remove', { user_id: userId });
  revalidatePath(back(slug));
  redirect(userId === me.id ? '/brands' : back(slug, '?saved=1'));
}

// Accepting: either already signed in as the invited email, or create the account (password chosen here).
export async function acceptInvite(token: string, form: FormData) {
  const db = admin();
  const { data: inv } = await db.from('brand_invites').select('*').eq('token_hash', hashKey(token)).is('accepted_at', null).gt('expires_at', new Date().toISOString()).maybeSingle();
  if (!inv) redirect(`/invite/${token}?err=invalid`);
  const s = sessionClient();
  let { data: { user } } = await s.auth.getUser();
  if (user && user.email?.toLowerCase() !== inv!.email) redirect(`/invite/${token}?err=wrong_user`);
  if (!user) {
    const pw = String(form.get('password') ?? '');
    if (pw.length < 10) redirect(`/invite/${token}?err=short`);
    const created = await db.auth.admin.createUser({ email: inv!.email, password: pw, email_confirm: true });
    if (created.error) redirect(`/invite/${token}?err=exists`);
    const signed = await s.auth.signInWithPassword({ email: inv!.email, password: pw });
    if (signed.error) redirect(`/invite/${token}?err=signin`);
    user = signed.data.user;
  }
  await db.from('brand_members').upsert({ brand_id: inv!.brand_id, user_id: user!.id, role: inv!.role }, { onConflict: 'brand_id,user_id' });
  await db.from('brand_invites').update({ accepted_at: new Date().toISOString() }).eq('id', inv!.id);
  await audit(inv!.brand_id, user!, 'team.join', { role: inv!.role });
  const { data: b } = await db.from('brands').select('slug').eq('id', inv!.brand_id).single();
  redirect(`/b/${b?.slug}`);
}
