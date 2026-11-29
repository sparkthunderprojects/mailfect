import Link from 'next/link';
import type { SupabaseClient } from '@supabase/supabase-js';

// Checklist worked out from real data, so ticks can't go stale. Hides itself once everything is done.
export async function Onboarding({ db, brand, slug }: { db: SupabaseClient; brand: { id: string; physical_address?: string | null }; slug: string }) {
  const c = async (t: string, f?: (q: any) => any) => { let q = db.from(t).select('id', { count: 'exact', head: true }).eq('brand_id', brand.id); if (f) q = f(q); return ((await q).count ?? 0) > 0; };
  const [contacts, campaign, sent, form, journey] = await Promise.all([
    c('contacts', (q) => q.eq('status', 'subscribed')), c('campaigns'), c('campaigns', (q) => q.eq('status', 'sent')), c('forms'), c('journeys'),
  ]);
  const steps = [
    { done: !!brand.physical_address, label: 'Add your postal address and sender details', href: '/settings', why: 'Required by law before you can send marketing email.' },
    { done: contacts, label: 'Add or import your first contacts', href: '/contacts', why: 'Only people who agreed to hear from you.' },
    { done: form, label: 'Create a sign-up form to collect subscribers', href: '/forms', why: 'Embed it on your website or share the link.' },
    { done: campaign, label: 'Create your first campaign', href: '/campaigns', why: 'Use the drag-and-drop builder.' },
    { done: sent, label: 'Send a campaign', href: '/campaigns', why: 'Send yourself a test first.' },
    { done: journey, label: 'Set up an automated journey (e.g. a welcome series)', href: '/journeys', why: 'Starts by itself when someone signs up.' },
  ];
  const left = steps.filter((s) => !s.done).length;
  if (!left) return null;
  return (
    <div className="card" style={{ marginBottom: 16 }}>
      <strong>Get started — {steps.length - left} of {steps.length} done</strong>
      {steps.map((s) => (
        <div key={s.label} className="row" style={{ justifyContent: 'flex-start', gap: 10, padding: '6px 0' }}>
          <span aria-hidden>{s.done ? '✅' : '⬜'}</span>
          <span style={s.done ? { textDecoration: 'line-through', opacity: 0.6 } : undefined}>{s.done ? s.label : <Link href={`/b/${slug}${s.href}`}>{s.label}</Link>}{!s.done && <span className="muted small"> — {s.why}</span>}</span>
        </div>))}
      <p className="muted small">Stuck? <Link href="/help">Help centre</Link></p>
    </div>
  );
}
