import { notFound } from 'next/navigation';
import { sessionClient } from '@/lib/supabase';
import { EmailBuilder } from '@/components/email-builder';
import { STARTERS } from '@/lib/starters';
import type { Design } from '@/lib/builder';

export default async function TemplateDesign(props: { params: Promise<{ slug: string; id: string }> }) {
  const params = await props.params;
  const db = sessionClient();
  const { data: brand } = await db.from('brands').select('id, brand_kit').eq('slug', params.slug).maybeSingle();
  if (!brand) notFound();
  const { data: t } = await db.from('templates').select('id, subject, design').eq('id', params.id).eq('brand_id', brand.id).maybeSingle();
  if (!t) notFound();
  const { data: media } = await db.from('media_assets').select('id, name, url').eq('brand_id', brand.id).order('created_at', { ascending: false }).limit(100);
  return <EmailBuilder brandId={brand.id} target="template" id={t.id} subject={t.subject} kit={brand.brand_kit ?? {}} media={media ?? []}
    initial={(t.design as Design) ?? STARTERS.blank.build()} backHref={`/b/${params.slug}/templates`} />;
}
