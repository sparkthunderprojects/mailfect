'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { randomUUID } from 'crypto';
import { admin } from '@/lib/supabase';
import { requireMember } from '@/lib/auth';
import { renderDesign, type Design, type Kit } from '@/lib/builder';
import { STARTERS } from '@/lib/starters';
import { optionalEnv } from '@/lib/env';

async function kitFor(brandId: string): Promise<Kit> {
  const { data } = await admin().from('brands').select('brand_kit, slug').eq('id', brandId).single();
  return { ...((data?.brand_kit ?? {}) as Kit), brand_slug: data?.slug, app_url: optionalEnv('NEXT_PUBLIC_APP_URL') ?? '' };
}
const cleanDesign = (d: unknown): Design => {
  const blocks = Array.isArray((d as Design)?.blocks) ? (d as Design).blocks.slice(0, 80) : [];
  return { blocks: blocks.map((b) => ({ id: String(b.id).slice(0, 20), type: b.type, p: Object.fromEntries(Object.entries(b.p ?? {}).map(([k, v]) => [k, String(v).slice(0, 20000)])), ...(b.show_tag ? { show_tag: String(b.show_tag).slice(0, 40) } : {}) })) };
};

// Saves the design JSON and the email HTML rendered from it, on a campaign or a template.
export async function saveDesign(brandId: string, target: 'campaign' | 'template' | 'page', id: string, designIn: unknown, subject: string): Promise<{ ok: boolean; error?: string }> {
  await requireMember(brandId);
  const design = cleanDesign(designIn);
  const kit = await kitFor(brandId);
  if (target === 'page') {
    const title = subject.trim() || 'Untitled page';
    const { error } = await admin().from('pages').update({ design, title, html: renderDesign(design, kit, { web: true, title }), updated_at: new Date().toISOString() }).eq('id', id).eq('brand_id', brandId);
    return error ? { ok: false, error: error.message } : { ok: true };
  }
  const html = renderDesign(design, kit);
  const table = target === 'campaign' ? 'campaigns' : 'templates';
  const q = admin().from(table).update({ design, html, subject: subject.trim() || 'Subject' }).eq('id', id).eq('brand_id', brandId);
  const { error } = target === 'campaign' ? await q.in('status', ['draft', 'scheduled']) : await q;
  return error ? { ok: false, error: error.message } : { ok: true };
}

export async function startCampaignFromStarter(brandId: string, slug: string, form: FormData) {
  await requireMember(brandId);
  const st = STARTERS[String(form.get('starter'))] ?? STARTERS.blank;
  const design = st.build();
  const { data } = await admin().from('campaigns').insert({
    brand_id: brandId, name: String(form.get('name') ?? '').trim() || `${st.name} campaign`, subject: st.subject, design, html: renderDesign(design, await kitFor(brandId)),
  }).select('id').single();
  redirect(`/b/${slug}/campaigns/${data!.id}/design`);
}

export async function startTemplateFromStarter(brandId: string, slug: string, form: FormData) {
  await requireMember(brandId);
  const st = STARTERS[String(form.get('starter'))] ?? STARTERS.blank;
  const design = st.build();
  const name = String(form.get('name') ?? '').trim() || `${st.name} template`;
  const { data } = await admin().from('templates').upsert({
    brand_id: brandId, name, subject: st.subject, design, html: renderDesign(design, await kitFor(brandId)), kind: 'marketing', updated_at: new Date().toISOString(),
  }, { onConflict: 'brand_id,name' }).select('id').single();
  redirect(`/b/${slug}/templates/${data!.id}/design`);
}

export async function campaignFromTemplate(brandId: string, slug: string, templateId: string) {
  await requireMember(brandId);
  const { data: t } = await admin().from('templates').select('name, subject, html, design').eq('id', templateId).eq('brand_id', brandId).maybeSingle();
  if (!t) return;
  const { data } = await admin().from('campaigns').insert({ brand_id: brandId, name: t.name, subject: t.subject, html: t.html, design: t.design, template_id: templateId }).select('id').single();
  redirect(t.design ? `/b/${slug}/campaigns/${data!.id}/design` : `/b/${slug}/campaigns/${data!.id}`);
}

export async function saveBrandKit(brandId: string, slug: string, form: FormData) {
  await requireMember(brandId, { role: 'admin', audit: 'brandkit.update' });
  const v = (k: string) => String(form.get(k) ?? '').trim();
  const kit: Kit = { logo_url: v('logo_url'), primary: v('primary'), text: v('text'), bg: v('bg'), font: v('font'), radius: Number(v('radius')) || 6 };
  await admin().from('brands').update({ brand_kit: kit }).eq('id', brandId);
  revalidatePath(`/b/${slug}`, 'layout');
  redirect(`/b/${slug}/settings?kit=saved`);
}

export type Media = { id: string; name: string; url: string };

export async function uploadMedia(brandId: string, form: FormData): Promise<{ ok: boolean; media?: Media; error?: string }> {
  await requireMember(brandId);
  const file = form.get('file');
  if (!(file instanceof File) || !file.size) return { ok: false, error: 'Choose an image.' };
  if (file.size > 5_000_000) return { ok: false, error: 'Images must be under 5 MB.' };
  if (!['image/png', 'image/jpeg', 'image/gif', 'image/webp'].includes(file.type)) return { ok: false, error: 'PNG, JPG, GIF or WebP only.' };
  const db = admin();
  const safe = file.name.toLowerCase().replace(/[^a-z0-9._-]/g, '-').slice(-60);
  const path = `${brandId}/${randomUUID().slice(0, 8)}-${safe}`;
  const up = await db.storage.from('mailfect-media').upload(path, await file.arrayBuffer(), { contentType: file.type });
  if (up.error) return { ok: false, error: up.error.message };
  const url = db.storage.from('mailfect-media').getPublicUrl(path).data.publicUrl;
  const { data } = await db.from('media_assets').insert({ brand_id: brandId, name: file.name, path, url, size_bytes: file.size }).select('id, name, url').single();
  return { ok: true, media: data as Media };
}

export async function deleteMedia(brandId: string, slug: string, id: string) {
  await requireMember(brandId);
  const db = admin();
  const { data } = await db.from('media_assets').select('path').eq('id', id).eq('brand_id', brandId).maybeSingle();
  if (data) { await db.storage.from('mailfect-media').remove([data.path]); await db.from('media_assets').delete().eq('id', id); }
  revalidatePath(`/b/${slug}/media`);
}
