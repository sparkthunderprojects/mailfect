import { admin } from './supabase';
import { hashKey } from './tokens';
import type { Brand } from './send';

// Resolve "Authorization: Bearer mfk_..." to the brand it belongs to.
export async function brandFromRequest(req: Request): Promise<Brand | null> {
  const h = req.headers.get('authorization') ?? '';
  const key = h.startsWith('Bearer ') ? h.slice(7).trim() : '';
  if (!key.startsWith('mfk_')) return null;
  const db = admin();
  const { data: k } = await db
    .from('brand_api_keys')
    .select('brand_id, revoked_at')
    .eq('key_hash', hashKey(key))
    .maybeSingle();
  if (!k || k.revoked_at) return null;
  const { data: brand } = await db
    .from('brands')
    .select('id, name, from_name, from_email, reply_to, physical_address')
    .eq('id', k.brand_id)
    .single();
  return (brand as Brand) ?? null;
}
