import type { SupabaseClient } from '@supabase/supabase-js';

import { emit } from './webhooks';

const WINDOW_DAYS = 30;

// Records a sale and credits it to the campaign whose email this contact clicked most recently
// in the last 30 days (last-click attribution). No click in that window = unattributed.
export async function recordRevenue(db: SupabaseClient, brandId: string, a: { email: string; amount: number; currency?: string; order_ref?: string | null; occurred_at?: string }) {
  const email = a.email.trim().toLowerCase();
  if (!(a.amount >= 0) || !email) return { ok: false as const, error: 'email and a non-negative amount are required' };
  const when = a.occurred_at && !Number.isNaN(Date.parse(a.occurred_at)) ? new Date(a.occurred_at) : new Date();

  const { data: contact } = await db.from('contacts').select('id').eq('brand_id', brandId).eq('email', email).maybeSingle();
  let campaignId: string | null = null;
  if (contact) {
    const { data: msgs } = await db.from('messages').select('id, campaign_id').eq('contact_id', contact.id).not('campaign_id', 'is', null).limit(500);
    const byId = new Map((msgs ?? []).map((m) => [m.id, m.campaign_id as string]));
    if (byId.size) {
      const since = new Date(when.getTime() - WINDOW_DAYS * 86400e3).toISOString();
      const { data: ev } = await db.from('message_events').select('message_id, created_at').eq('type', 'email.clicked').in('message_id', [...byId.keys()])
        .gte('created_at', since).lte('created_at', when.toISOString()).order('created_at', { ascending: false }).limit(1);
      if (ev?.[0]) campaignId = byId.get(ev[0].message_id) ?? null;
    }
  }
  const { data, error } = await db.from('revenue_events').insert({
    brand_id: brandId, contact_id: contact?.id ?? null, order_ref: a.order_ref?.toString().slice(0, 120) || null,
    amount: Math.round(a.amount * 100) / 100, currency: (a.currency ?? 'GBP').toUpperCase().slice(0, 3), campaign_id: campaignId, occurred_at: when.toISOString(),
  }).select('id, campaign_id').single();
  if (error) return error.code === '23505' ? { ok: true as const, duplicate: true as const, campaign_id: null } : { ok: false as const, error: error.message };
  await emit(brandId, 'order.recorded', { email, amount: Math.round(a.amount * 100) / 100, currency: (a.currency ?? 'GBP').toUpperCase().slice(0, 3), order_ref: a.order_ref ?? null, campaign_id: data.campaign_id });
  return { ok: true as const, id: data.id, campaign_id: data.campaign_id as string | null };
}
