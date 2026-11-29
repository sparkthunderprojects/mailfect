import { redirect } from 'next/navigation';
import { sessionClient, admin } from './supabase';

export type Role = 'viewer' | 'editor' | 'admin';
const RANK: Record<Role, number> = { viewer: 0, editor: 1, admin: 2 };

// The signed-in user must belong to the brand with at least the given role (default: editor, i.e. may change things).
// Optionally writes an audit-log line once access is confirmed.
export async function requireMember(brandId: string, opts: { role?: Role; audit?: string; detail?: Record<string, unknown> } = {}) {
  const s = sessionClient();
  const { data: { user } } = await s.auth.getUser();
  if (!user) redirect('/login');
  const { data } = await s.from('brand_members').select('role').eq('brand_id', brandId).eq('user_id', user.id).maybeSingle();
  if (!data) throw new Error('Not a member of this brand');
  if (RANK[data.role as Role] < RANK[opts.role ?? 'editor']) throw new Error('Your role does not allow this');
  if (opts.audit) await audit(brandId, user, opts.audit, opts.detail);
  return user;
}

export async function audit(brandId: string, user: { id: string; email?: string | null }, action: string, detail: Record<string, unknown> = {}) {
  try { await admin().from('audit_log').insert({ brand_id: brandId, user_id: user.id, actor_email: user.email ?? null, action, detail }); } catch { /* never block the action */ }
}

export async function myRole(brandId: string): Promise<Role | null> {
  const s = sessionClient();
  const { data: { user } } = await s.auth.getUser();
  if (!user) return null;
  const { data } = await s.from('brand_members').select('role').eq('brand_id', brandId).eq('user_id', user.id).maybeSingle();
  return (data?.role as Role) ?? null;
}
