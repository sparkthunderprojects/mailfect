import { redirect } from 'next/navigation';
import { sessionClient } from './supabase';

// Same check as in app/actions.ts: the signed-in user must belong to the brand.
export async function requireMember(brandId: string) {
  const s = sessionClient();
  const { data: { user } } = await s.auth.getUser();
  if (!user) redirect('/login');
  const { data } = await s.from('brand_members').select('brand_id').eq('brand_id', brandId).eq('user_id', user.id).maybeSingle();
  if (!data) throw new Error('Not a member of this brand');
  return user;
}
