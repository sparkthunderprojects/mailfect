import { notFound } from 'next/navigation';
import { sessionClient } from '@/lib/supabase';
import { optionalEnv } from '@/lib/env';
import { EmailBuilder } from '@/components/email-builder';
import type { Design } from '@/lib/builder';

export default async function PageDesign(props: { params: Promise<{ slug: string; id: string }> }) {
  const params = await props.params;
  const db = sessionClient();
  const { data: brand } = await db.from('brands').select('id, brand_kit').eq('slug', params.slug).maybeSingle();
  if (!brand) notFound();
  const { data: p } = await db.from('pages').select('id, title, design').eq('id', params.id).eq('brand_id', brand.id).maybeSingle();
  if (!p) notFound();
  const { data: media } = await db.from('media_assets').select('id, name, url').eq('brand_id', brand.id).order('created_at', { ascending: false }).limit(100);
  const kit = { ...(brand.brand_kit ?? {}), brand_slug: params.slug, app_url: optionalEnv('NEXT_PUBLIC_APP_URL') ?? '' };
  return <EmailBuilder brandId={brand.id} target="page" id={p.id} subject={p.title} kit={kit} media={media ?? []} initial={p.design as Design} backHref={`/b/${params.slug}/pages`} />;
}
