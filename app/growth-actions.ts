'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { admin } from '@/lib/supabase';
import { requireMember } from '@/lib/auth';
import { slugify } from '@/lib/forms';
import { newBlock, type Block, type BlockType } from '@/lib/builder';

const v = (f: FormData, k: string) => String(f.get(k) ?? '').trim();
const unique = (base: string) => base || 'item-' + Math.random().toString(36).slice(2, 6);

export async function createForm(brandId: string, slug: string, f: FormData) {
  await requireMember(brandId);
  const db = admin();
  const name = v(f, 'name') || 'Sign-up form';
  const { data, error } = await db.from('forms').insert({ brand_id: brandId, name, slug: unique(slugify(name)), title: name }).select('id').single();
  if (error) redirect(`/b/${slug}/forms?err=exists`);
  redirect(`/b/${slug}/forms/${data!.id}`);
}

export async function updateForm(brandId: string, slug: string, id: string, f: FormData) {
  await requireMember(brandId);
  const redirectUrl = v(f, 'redirect_url');
  await admin().from('forms').update({
    name: v(f, 'name'), title: v(f, 'title'), description: v(f, 'description'), button_label: v(f, 'button_label') || 'Subscribe',
    success_message: v(f, 'success_message') || 'Thanks for subscribing!', redirect_url: /^https?:\/\//.test(redirectUrl) ? redirectUrl : null,
    consent_text: v(f, 'consent_text').slice(0, 600) || null, privacy_url: /^https?:\/\//.test(v(f, 'privacy_url')) ? v(f, 'privacy_url') : null,
    list_id: v(f, 'list_id') || null, tag: v(f, 'tag').toLowerCase().replace(/[^a-z0-9 _-]/g, '') || null,
    collect_name: f.get('collect_name') === 'on', status: f.get('status') === 'paused' ? 'paused' : 'active',
    popup_delay_seconds: Math.min(120, Math.max(0, Number(v(f, 'popup_delay_seconds')) || 5)),
  }).eq('id', id).eq('brand_id', brandId);
  revalidatePath(`/b/${slug}/forms`);
  redirect(`/b/${slug}/forms/${id}?saved=1`);
}

export async function deleteForm(brandId: string, slug: string, id: string) {
  await requireMember(brandId);
  await admin().from('forms').delete().eq('id', id).eq('brand_id', brandId);
  redirect(`/b/${slug}/forms`);
}

const bl = (type: BlockType, p: Record<string, string> = {}): Block => ({ ...newBlock(type), p: { ...newBlock(type).p, ...p } });

export async function createPage(brandId: string, slug: string, f: FormData) {
  await requireMember(brandId);
  const title = v(f, 'title') || 'New page';
  const design = { blocks: [bl('logo'), bl('heading', { text: title, align: 'center' }), bl('text', { text: 'Tell visitors what this page is about.', align: 'center' }), bl('form', { form: v(f, 'form') }), bl('social')] };
  const { data, error } = await admin().from('pages').insert({ brand_id: brandId, title, slug: unique(slugify(v(f, 'slug') || title)), design, is_home: f.get('is_home') === 'on' }).select('id').single();
  if (error) redirect(`/b/${slug}/pages?err=exists`);
  redirect(`/b/${slug}/pages/${data!.id}/design`);
}

export async function setPageStatus(brandId: string, slug: string, id: string, status: 'draft' | 'published') {
  await requireMember(brandId);
  const db = admin();
  if (status === 'published') {
    const { data: p } = await db.from('pages').select('html').eq('id', id).eq('brand_id', brandId).maybeSingle();
    if (!p?.html) redirect(`/b/${slug}/pages?err=nohtml`); // never published without having been saved in the builder
  }
  await db.from('pages').update({ status }).eq('id', id).eq('brand_id', brandId);
  revalidatePath(`/b/${slug}/pages`);
}

export async function makeHome(brandId: string, slug: string, id: string) {
  await requireMember(brandId);
  const db = admin();
  await db.from('pages').update({ is_home: false }).eq('brand_id', brandId);
  await db.from('pages').update({ is_home: true }).eq('id', id).eq('brand_id', brandId);
  revalidatePath(`/b/${slug}/pages`);
}

export async function deletePage(brandId: string, slug: string, id: string) {
  await requireMember(brandId);
  await admin().from('pages').delete().eq('id', id).eq('brand_id', brandId);
  revalidatePath(`/b/${slug}/pages`);
}

export async function createSurvey(brandId: string, slug: string, f: FormData) {
  await requireMember(brandId);
  const name = v(f, 'name') || 'Survey';
  const questions = [{ id: 'q1', type: 'rating', label: 'How would you rate us?' }, { id: 'q2', type: 'text', label: 'Anything else you would like to tell us?' }];
  const { data, error } = await admin().from('surveys').insert({ brand_id: brandId, name, slug: unique(slugify(name)), questions }).select('id').single();
  if (error) redirect(`/b/${slug}/surveys?err=exists`);
  redirect(`/b/${slug}/surveys/${data!.id}`);
}

type Q = { id: string; type: 'choice' | 'rating' | 'text'; label: string; options?: string[] };
export async function saveSurvey(brandId: string, id: string, p: { name: string; intro: string; thank_you: string; status: 'draft' | 'open' | 'closed'; questions: Q[] }): Promise<{ ok: boolean; error?: string }> {
  await requireMember(brandId);
  const questions = (p.questions ?? []).slice(0, 30).map((q) => ({ id: String(q.id).slice(0, 12), type: q.type, label: String(q.label).slice(0, 300), ...(q.type === 'choice' ? { options: (q.options ?? []).map((o) => String(o).trim().slice(0, 120)).filter(Boolean).slice(0, 12) } : {}) }));
  if (p.status === 'open') {
    if (!questions.length) return { ok: false, error: 'Add at least one question before opening the survey.' };
    if (questions.some((q) => !q.label.trim())) return { ok: false, error: 'Every question needs some text.' };
    if (questions.some((q) => q.type === 'choice' && (q.options?.length ?? 0) < 2)) return { ok: false, error: 'Multiple-choice questions need at least two options.' };
  }
  const { error } = await admin().from('surveys').update({ name: p.name.trim() || 'Survey', intro: p.intro, thank_you: p.thank_you || 'Thank you!', status: p.status, questions }).eq('id', id).eq('brand_id', brandId);
  return error ? { ok: false, error: error.message } : { ok: true };
}

export async function deleteSurvey(brandId: string, slug: string, id: string) {
  await requireMember(brandId);
  await admin().from('surveys').delete().eq('id', id).eq('brand_id', brandId);
  redirect(`/b/${slug}/surveys`);
}
