'use server';
import { requireMember } from '@/lib/auth';
import { admin } from '@/lib/supabase';
import { aiConfigured, writeEmail, draftToHtml } from '@/lib/ai';

export type AiState = { error?: string; subjects?: string[]; html?: string; cta?: string };

export async function aiWrite(brandId: string, _prev: AiState, form: FormData): Promise<AiState> {
  await requireMember(brandId, { audit: 'ai.write' });
  if (!aiConfigured()) return { error: 'AI writing is not connected yet. See Connect services.' };
  const brief = String(form.get('brief') ?? '').trim();
  if (brief.length < 10) return { error: 'Describe the email in a sentence or two.' };
  const { data: b } = await admin().from('brands').select('name').eq('id', brandId).single();
  const r = await writeEmail({ brand: b?.name ?? '', brief, tone: String(form.get('tone') ?? 'friendly') });
  return r.ok ? { subjects: r.draft.subjects, html: draftToHtml(r.draft), cta: r.draft.cta } : { error: r.error };
}
