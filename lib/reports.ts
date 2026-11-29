import type { SupabaseClient } from '@supabase/supabase-js';
import { stripUtm } from './utm';

export type Row = {
  id: string; name: string; subject: string; sent_at: string | null; recipients: number;
  sent: number; delivered: number; opened: number; clicked: number; bounced: number; complained: number;
  revenue: number; orders: number;
};
export const COLS = {
  sent_at: 'Sent on', recipients: 'Recipients', delivered_pct: 'Delivered %', open_pct: 'Open rate', click_pct: 'Click rate', cto_pct: 'Click-to-open',
  bounce_pct: 'Bounce rate', complaint_pct: 'Complaint rate', orders: 'Orders', revenue: 'Revenue', rev_per: 'Revenue per recipient',
} as const;
export type ColKey = keyof typeof COLS;
export const DEFAULT_COLS: ColKey[] = ['sent_at', 'recipients', 'open_pct', 'click_pct', 'revenue'];

const pct = (n: number, d: number) => (d ? Math.round((n / d) * 1000) / 10 : 0);
export function cell(r: Row, k: ColKey): string | number {
  switch (k) {
    case 'sent_at': return r.sent_at ? r.sent_at.slice(0, 10) : '';
    case 'recipients': return r.recipients;
    case 'delivered_pct': return pct(r.delivered, r.sent);
    case 'open_pct': return pct(r.opened, r.delivered);
    case 'click_pct': return pct(r.clicked, r.delivered);
    case 'cto_pct': return pct(r.clicked, r.opened);
    case 'bounce_pct': return pct(r.bounced, r.sent);
    case 'complaint_pct': return pct(r.complained, r.sent);
    case 'orders': return r.orders;
    case 'revenue': return r.revenue.toFixed(2);
    case 'rev_per': return r.recipients ? (r.revenue / r.recipients).toFixed(2) : '0.00';
  }
}
export const isPct = (k: ColKey) => k.endsWith('_pct');

// Stats for sent campaigns (optionally within the last N days or a given set of ids).
export async function campaignRows(db: SupabaseClient, brandId: string, o: { days?: number; ids?: string[] } = {}): Promise<Row[]> {
  let q = db.from('campaigns').select('id, name, subject, sent_at, recipient_count').eq('brand_id', brandId).eq('status', 'sent').order('sent_at', { ascending: false }).limit(200);
  if (o.ids) q = q.in('id', o.ids);
  if (o.days) q = q.gte('sent_at', new Date(Date.now() - o.days * 86400e3).toISOString());
  const { data: camps } = await q;
  const list = camps ?? [];
  const [stats, rev] = await Promise.all([
    Promise.all(list.map((c) => db.rpc('campaign_stats', { p_campaign: c.id }))),
    list.length ? db.from('revenue_events').select('campaign_id, amount').eq('brand_id', brandId).in('campaign_id', list.map((c) => c.id)) : Promise.resolve({ data: [] as { campaign_id: string; amount: number }[] }),
  ]);
  return list.map((c, i) => {
    const s = ((stats[i].data as Record<string, number>[] | null) ?? [])[0] ?? {};
    const mine = (rev.data ?? []).filter((r) => r.campaign_id === c.id);
    return { id: c.id, name: c.name, subject: c.subject, sent_at: c.sent_at, recipients: c.recipient_count ?? 0,
      sent: Number(s.sent ?? 0), delivered: Number(s.delivered ?? 0), opened: Number(s.opened ?? 0), clicked: Number(s.clicked ?? 0), bounced: Number(s.bounced ?? 0), complained: Number(s.complained ?? 0),
      revenue: mine.reduce((t, r) => t + Number(r.amount), 0), orders: mine.length };
  });
}

// Clicks per link for a campaign: total clicks and distinct recipients who clicked.
export async function linkClicks(db: SupabaseClient, campaignId: string): Promise<{ url: string; clicks: number; people: number }[]> {
  const { data: msgs } = await db.from('messages').select('id').eq('campaign_id', campaignId).limit(20000);
  const ids = (msgs ?? []).map((m) => m.id);
  const map = new Map<string, { clicks: number; who: Set<string>; shown: string }>();
  for (let i = 0; i < ids.length; i += 200) {
    const { data: ev } = await db.from('message_events').select('message_id, payload').eq('type', 'email.clicked').in('message_id', ids.slice(i, i + 200)).limit(5000);
    for (const e of ev ?? []) {
      const raw = (e.payload as { data?: { click?: { link?: string } } })?.data?.click?.link;
      if (typeof raw !== 'string') continue;
      const key = stripUtm(raw);
      const cur = map.get(key) ?? { clicks: 0, who: new Set<string>(), shown: raw.replace(/([?&])utm_[^&]*/g, '').replace(/[?&]$/, '') };
      cur.clicks++; cur.who.add(e.message_id); map.set(key, cur);
    }
  }
  return [...map.entries()].map(([, v]) => ({ url: v.shown, clicks: v.clicks, people: v.who.size })).sort((a, b) => b.clicks - a.clicks);
}

// Email HTML with a small badge after every link showing how many people clicked it.
export function clickMapHtml(html: string, links: { url: string; clicks: number; people: number }[], delivered: number): string {
  const by = new Map(links.map((l) => [stripUtm(l.url), l]));
  const badge = (l?: { clicks: number; people: number }) => `<span style="display:inline-block;margin-left:6px;padding:1px 7px;border-radius:10px;background:${l ? '#16a34a' : '#9ca3af'};color:#fff;font:600 11px Arial;vertical-align:middle;white-space:nowrap">${l ? `${l.people} click${l.people === 1 ? '' : 's'}${delivered ? ` · ${Math.round((l.people / delivered) * 1000) / 10}%` : ''}` : '0 clicks'}</span>`;
  return html.replace(/<a\s[^>]*?href="(https?:\/\/[^"]+)"[^>]*>[\s\S]*?<\/a>/gi, (m, href: string) => m + badge(by.get(stripUtm(href))));
}

// Daily new / lost contacts and the running subscriber total for the last N days.
export async function growth(db: SupabaseClient, brandId: string, days: number) {
  const since = new Date(Date.now() - days * 86400e3); since.setUTCHours(0, 0, 0, 0);
  const iso = since.toISOString();
  const fetchAll = async (col: 'created_at' | 'unsubscribed_at') => {
    const out: string[] = [];
    for (let from = 0; ; from += 1000) {
      const { data } = await db.from('contacts').select(col).eq('brand_id', brandId).gte(col, iso).order(col).range(from, from + 999);
      out.push(...((data ?? []) as unknown as Record<string, string>[]).map((r) => r[col]));
      if (!data || data.length < 1000) break;
    }
    return out;
  };
  const [added, lost, { count: total }] = await Promise.all([fetchAll('created_at'), fetchAll('unsubscribed_at'), db.from('contacts').select('id', { count: 'exact', head: true }).eq('brand_id', brandId).eq('status', 'subscribed')]);
  const day = (s: string) => s.slice(0, 10);
  const rows: { day: string; added: number; lost: number; total: number }[] = [];
  for (let i = 0; i <= days; i++) { const d = new Date(since.getTime() + i * 86400e3).toISOString().slice(0, 10); rows.push({ day: d, added: 0, lost: 0, total: 0 }); }
  const idx = new Map(rows.map((r, i) => [r.day, i]));
  added.forEach((s) => { const i = idx.get(day(s)); if (i !== undefined) rows[i].added++; });
  lost.forEach((s) => { const i = idx.get(day(s)); if (i !== undefined) rows[i].lost++; });
  let running = total ?? 0;
  for (let i = rows.length - 1; i >= 0; i--) { rows[i].total = running; running -= rows[i].added - rows[i].lost; }
  return rows;
}
