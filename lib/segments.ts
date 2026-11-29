import type { SupabaseClient } from '@supabase/supabase-js';

export type Rule = { type: RuleType; value: string };
export type RuleType = 'tag' | 'list' | 'source' | 'joined_days' | 'opened_days' | 'clicked_days' | 'inactive_days';

export const RULE_LABELS: Record<RuleType, { label: string; hint: string }> = {
  tag: { label: 'Has tag', hint: 'e.g. vip' },
  list: { label: 'Is in list', hint: 'list name' },
  source: { label: 'Came from', hint: 'e.g. csv-import' },
  joined_days: { label: 'Joined in the last N days', hint: 'number of days' },
  opened_days: { label: 'Opened an email in the last N days', hint: 'number of days' },
  clicked_days: { label: 'Clicked an email in the last N days', hint: 'number of days' },
  inactive_days: { label: 'Has not opened in the last N days', hint: 'number of days' },
};

// Reads every row of a query that may exceed the 1,000-row API page.
async function all<T>(make: (from: number, to: number) => PromiseLike<{ data: T[] | null }>): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; from < 200000; from += 1000) {
    const { data } = await make(from, from + 999);
    out.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }
  return out;
}

const daysAgo = (n: number) => new Date(Date.now() - Math.max(1, n) * 864e5).toISOString();

// Returns the ids of *subscribed* contacts matching the segment.
export async function resolveSegment(db: SupabaseClient, brandId: string, match: 'all' | 'any', rules: Rule[]): Promise<string[]> {
  const base = new Set((await all<{ id: string }>((a, b) =>
    db.from('contacts').select('id').eq('brand_id', brandId).eq('status', 'subscribed').order('id').range(a, b))).map((r) => r.id));
  if (!rules.length) return [...base];

  const engaged = async (type: string, days: number) => {
    const rows = await all<{ messages: { contact_id: string | null } | { contact_id: string | null }[] }>((a, b) =>
      db.from('message_events').select('messages!inner(contact_id, brand_id)')
        .eq('type', type).eq('messages.brand_id', brandId).gte('created_at', daysAgo(days)).order('id').range(a, b) as any);
    return new Set(rows.flatMap((r) => (Array.isArray(r.messages) ? r.messages : [r.messages])).map((m) => m?.contact_id).filter(Boolean) as string[]);
  };

  const sets: Set<string>[] = [];
  for (const r of rules) {
    const v = r.value.trim();
    const n = Number(v);
    let s = new Set<string>();
    if (r.type === 'tag') s = new Set((await all<{ id: string }>((a, b) => db.from('contacts').select('id').eq('brand_id', brandId).contains('tags', [v.toLowerCase()]).order('id').range(a, b))).map((x) => x.id));
    else if (r.type === 'source') s = new Set((await all<{ id: string }>((a, b) => db.from('contacts').select('id').eq('brand_id', brandId).eq('source', v).order('id').range(a, b))).map((x) => x.id));
    else if (r.type === 'joined_days') s = new Set((await all<{ id: string }>((a, b) => db.from('contacts').select('id').eq('brand_id', brandId).gte('created_at', daysAgo(n || 30)).order('id').range(a, b))).map((x) => x.id));
    else if (r.type === 'list') {
      const { data: l } = await db.from('lists').select('id').eq('brand_id', brandId).ilike('name', v).maybeSingle();
      if (l) s = new Set((await all<{ contact_id: string }>((a, b) => db.from('list_contacts').select('contact_id').eq('list_id', l.id).order('contact_id').range(a, b))).map((x) => x.contact_id));
    } else if (r.type === 'opened_days') s = await engaged('email.opened', n || 30);
    else if (r.type === 'clicked_days') s = await engaged('email.clicked', n || 30);
    else if (r.type === 'inactive_days') { const o = await engaged('email.opened', n || 90); s = new Set([...base].filter((id) => !o.has(id))); }
    sets.push(s);
  }
  const combined = match === 'all'
    ? [...sets[0]].filter((id) => sets.every((s) => s.has(id)))
    : [...new Set(sets.flatMap((s) => [...s]))];
  return combined.filter((id) => base.has(id));
}
