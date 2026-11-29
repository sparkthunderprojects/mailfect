import type { SupabaseClient } from '@supabase/supabase-js';
import { sendToContact, type Brand, type Contact } from './send';

export type Step =
  | { id: string; type: 'email'; template_id: string }
  | { id: string; type: 'wait'; amount: number; unit: 'minutes' | 'hours' | 'days' }
  | { id: string; type: 'branch'; cond: 'opened_last' | 'clicked_last' | 'has_tag'; value?: string; yes: string; no: string } // yes/no: 'next' | 'end' | step id
  | { id: string; type: 'tag'; action: 'add' | 'remove'; tag: string }
  | { id: string; type: 'end' };

export type Trigger = { type: 'event' | 'signup' | 'tag' | 'manual'; value?: string };
const UNIT_MS = { minutes: 60e3, hours: 3600e3, days: 86400e3 } as const;
const BRAND_COLS = 'id, name, from_name, from_email, reply_to, physical_address';
const cleanTag = (t: string) => t.trim().toLowerCase().replace(/[^a-z0-9 _-]/g, '').slice(0, 40);

// Puts a contact into every active journey whose trigger matches. A contact is never in the
// same journey twice at once, and (unless the journey allows re-entry) never enters it again.
export async function enrollContact(db: SupabaseClient, brandId: string, contactId: string, trig: Trigger): Promise<number> {
  let q = db.from('journeys').select('id, first_step, allow_reentry').eq('brand_id', brandId).eq('status', 'active').eq('trigger_type', trig.type);
  if (trig.type === 'event' || trig.type === 'tag') q = q.eq('trigger_value', trig.value ?? '');
  const { data: js } = await q;
  let n = 0;
  for (const j of js ?? []) {
    if (!j.first_step) continue;
    if (!j.allow_reentry) {
      const { count } = await db.from('journey_enrollments').select('id', { count: 'exact', head: true }).eq('journey_id', j.id).eq('contact_id', contactId);
      if (count) continue;
    }
    const { error } = await db.from('journey_enrollments').insert({ journey_id: j.id, brand_id: brandId, contact_id: contactId, current_step: j.first_step, next_run_at: new Date().toISOString() });
    if (!error) n++; // a unique-index conflict (already active) is ignored
  }
  return n;
}

async function opened(db: SupabaseClient, messageId: string | null, type: 'email.opened' | 'email.clicked') {
  if (!messageId) return false;
  const { count } = await db.from('message_events').select('id', { count: 'exact', head: true }).eq('message_id', messageId).eq('type', type);
  return !!count;
}

async function finish(db: SupabaseClient, id: string, status: 'completed' | 'exited') {
  await db.from('journey_enrollments').update({ status, finished_at: new Date().toISOString(), current_step: null }).eq('id', id);
}

type Enr = { id: string; journey_id: string; brand_id: string; contact_id: string; current_step: string | null; last_message_id: string | null };

// Runs one enrolment forward until it has to wait, ends, or hits the safety limit.
async function advance(db: SupabaseClient, e: Enr, steps: Step[]) {
  const { data: contact } = await db.from('contacts').select('*').eq('id', e.contact_id).maybeSingle();
  if (!contact || ['unsubscribed', 'bounced', 'complained'].includes(contact.status)) return finish(db, e.id, 'exited');
  let cur = e.current_step;
  let lastMsg = e.last_message_id;
  const goto = (target: string, idx: number) => (target === 'next' ? steps[idx + 1]?.id ?? null : target === 'end' ? null : target);

  for (let guard = 0; guard < 12; guard++) {
    const idx = steps.findIndex((s) => s.id === cur);
    if (idx < 0) return finish(db, e.id, 'completed');
    const step = steps[idx];
    const next = steps[idx + 1]?.id ?? null;

    if (step.type === 'end') return finish(db, e.id, 'completed');

    if (step.type === 'wait') {
      const ms = Math.max(0, step.amount) * UNIT_MS[step.unit];
      if (!next) return finish(db, e.id, 'completed');
      await db.from('journey_enrollments').update({ current_step: next, next_run_at: new Date(Date.now() + ms).toISOString(), last_message_id: lastMsg }).eq('id', e.id);
      return;
    }
    if (step.type === 'tag') {
      const tag = cleanTag(step.tag);
      if (tag) {
        if (step.action === 'add') await db.rpc('add_tag', { p_ids: [contact.id], p_tag: tag });
        else await db.from('contacts').update({ tags: (contact.tags ?? []).filter((t: string) => t !== tag) }).eq('id', contact.id);
        contact.tags = step.action === 'add' ? [...(contact.tags ?? []), tag] : (contact.tags ?? []).filter((t: string) => t !== tag);
      }
      cur = next;
    } else if (step.type === 'branch') {
      const yes = step.cond === 'opened_last' ? await opened(db, lastMsg, 'email.opened')
        : step.cond === 'clicked_last' ? await opened(db, lastMsg, 'email.clicked')
        : (contact.tags ?? []).includes(cleanTag(step.value ?? ''));
      cur = goto(yes ? step.yes : step.no, idx);
    } else if (step.type === 'email') {
      const [{ data: tpl }, { data: brand }] = await Promise.all([
        db.from('templates').select('subject, html, kind').eq('id', step.template_id).maybeSingle(),
        db.from('brands').select(BRAND_COLS).eq('id', e.brand_id).single(),
      ]);
      if (tpl && brand) {
        const r = await sendToContact({
          brand: brand as Brand, contact: contact as Contact, subject: tpl.subject, html: tpl.html, kind: 'automation', journeyId: e.journey_id,
          marketing: tpl.kind === 'marketing', idempotencyKey: `jr-${e.id}-${step.id}`,
        });
        if (r.ok) {
          const { data: m } = await db.from('messages').select('id').eq('idempotency_key', `jr-${e.id}-${step.id}`).maybeSingle();
          if (m) lastMsg = m.id;
        }
      }
      cur = next;
    }
    if (cur === null) return finish(db, e.id, 'completed');
    await db.from('journey_enrollments').update({ current_step: cur, last_message_id: lastMsg }).eq('id', e.id);
  }
  // Safety limit reached (e.g. a loop): try again on the next tick.
  await db.from('journey_enrollments').update({ next_run_at: new Date(Date.now() + 60e3).toISOString() }).eq('id', e.id);
}

// Called every minute by the cron endpoint. Claims due enrolments by pushing their next_run_at
// forward first, so two overlapping ticks cannot process the same person twice.
export async function runJourneys(db: SupabaseClient): Promise<number> {
  const { data: due } = await db.from('journey_enrollments')
    .select('id, journey_id, brand_id, contact_id, current_step, last_message_id, journeys!inner(status, steps)')
    .eq('status', 'active').lte('next_run_at', new Date().toISOString()).eq('journeys.status', 'active').limit(40);
  let n = 0;
  for (const row of due ?? []) {
    const { data: claimed } = await db.from('journey_enrollments').update({ next_run_at: new Date(Date.now() + 5 * 60e3).toISOString() })
      .eq('id', row.id).lte('next_run_at', new Date().toISOString()).select('id').maybeSingle();
    if (!claimed) continue;
    const j: any = Array.isArray(row.journeys) ? row.journeys[0] : row.journeys;
    try { await advance(db, row as Enr, (j?.steps ?? []) as Step[]); n++; } catch { /* retried after the 5 minute claim lapses */ }
  }
  return n;
}
