'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { admin } from '@/lib/supabase';
import { requireMember } from '@/lib/auth';
import { renderDesign, type Kit } from '@/lib/builder';
import { PRESETS } from '@/lib/journey-presets';
import type { Step } from '@/lib/journeys';

const TRIGGERS = ['event', 'signup', 'tag', 'manual'];

export async function createJourney(brandId: string, slug: string, form: FormData) {
  await requireMember(brandId);
  const type = TRIGGERS.includes(String(form.get('trigger_type'))) ? String(form.get('trigger_type')) : 'event';
  const { data } = await admin().from('journeys').insert({
    brand_id: brandId, name: String(form.get('name') ?? '').trim() || 'New journey', trigger_type: type,
    trigger_value: String(form.get('trigger_value') ?? '').trim().toLowerCase() || null,
  }).select('id').single();
  redirect(`/b/${slug}/journeys/${data!.id}`);
}

export async function installPreset(brandId: string, slug: string, key: string) {
  await requireMember(brandId);
  const p = PRESETS[key];
  if (!p) return;
  const db = admin();
  const { data: brand } = await db.from('brands').select('brand_kit').eq('id', brandId).single();
  const stamp = Date.now().toString(36).slice(-4);
  const tpl: Record<string, string> = {};
  for (const e of p.emails) {
    const { data } = await db.from('templates').insert({
      brand_id: brandId, name: `${p.name} - ${e.subject} (${stamp})`, subject: e.subject, design: e.design, kind: 'marketing',
      html: renderDesign(e.design, (brand?.brand_kit ?? {}) as Kit),
    }).select('id').single();
    tpl[e.key] = data!.id;
  }
  const steps = p.build(tpl);
  const { data: j } = await db.from('journeys').insert({
    brand_id: brandId, name: p.name, trigger_type: p.trigger.type, trigger_value: p.trigger.value ?? null, steps, first_step: steps[0]?.id,
  }).select('id').single();
  redirect(`/b/${slug}/journeys/${j!.id}`);
}

type Payload = { name: string; trigger_type: string; trigger_value: string; allow_reentry: boolean; steps: Step[]; status: 'draft' | 'active' | 'paused' };

export async function saveJourney(brandId: string, journeyId: string, p: Payload): Promise<{ ok: boolean; error?: string }> {
  await requireMember(brandId);
  const db = admin();
  if (!TRIGGERS.includes(p.trigger_type)) return { ok: false, error: 'Invalid trigger' };
  const steps = (p.steps ?? []).slice(0, 40);
  const ids = new Set(steps.map((s) => s.id));
  if (p.status === 'active') {
    if (!steps.length) return { ok: false, error: 'Add at least one step before activating.' };
    if ((p.trigger_type === 'event' || p.trigger_type === 'tag') && !p.trigger_value.trim()) return { ok: false, error: 'Enter the event name or tag that starts this journey.' };
    const tpls = steps.filter((s) => s.type === 'email').map((s: any) => s.template_id);
    if (tpls.some((t) => !t)) return { ok: false, error: 'Every email step needs a template.' };
    if (tpls.length) {
      const { data } = await db.from('templates').select('id').eq('brand_id', brandId).in('id', tpls);
      if ((data?.length ?? 0) !== new Set(tpls).size) return { ok: false, error: 'An email step uses a template that no longer exists.' };
    }
    for (const s of steps) if (s.type === 'branch') for (const t of [s.yes, s.no]) if (!['next', 'end'].includes(t) && !ids.has(t)) return { ok: false, error: 'A branch points to a step that no longer exists.' };
  }
  const { error } = await db.from('journeys').update({
    name: p.name.trim() || 'Journey', trigger_type: p.trigger_type, trigger_value: p.trigger_value.trim().toLowerCase() || null,
    allow_reentry: !!p.allow_reentry, steps, first_step: steps[0]?.id ?? null, status: p.status, updated_at: new Date().toISOString(),
  }).eq('id', journeyId).eq('brand_id', brandId);
  return error ? { ok: false, error: error.message } : { ok: true };
}

export async function enrollByEmail(brandId: string, slug: string, journeyId: string, form: FormData) {
  await requireMember(brandId);
  const db = admin();
  const email = String(form.get('email') ?? '').trim().toLowerCase();
  const { data: c } = await db.from('contacts').select('id, status').eq('brand_id', brandId).eq('email', email).maybeSingle();
  const { data: j } = await db.from('journeys').select('first_step, status').eq('id', journeyId).eq('brand_id', brandId).maybeSingle();
  let msg = 'notfound';
  if (c && j?.first_step) {
    const { error } = await db.from('journey_enrollments').insert({ journey_id: journeyId, brand_id: brandId, contact_id: c.id, current_step: j.first_step });
    msg = error ? 'already' : 'ok';
  }
  revalidatePath(`/b/${slug}/journeys/${journeyId}`);
  redirect(`/b/${slug}/journeys/${journeyId}?enrolled=${msg}`);
}

export async function deleteJourney(brandId: string, slug: string, journeyId: string) {
  await requireMember(brandId);
  await admin().from('journeys').delete().eq('id', journeyId).eq('brand_id', brandId);
  redirect(`/b/${slug}/journeys`);
}
