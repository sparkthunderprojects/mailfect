import { notFound, redirect } from 'next/navigation';
import { sessionClient } from '@/lib/supabase';
import { EmailBuilder } from '@/components/email-builder';
import { STARTERS } from '@/lib/starters';
import type { Design } from '@/lib/builder';

export default async function CampaignDesign(props: { params: Promise<{ slug: string; id: string }> }) {
  const params = await props.params;
  const db = sessionClient();
  const { data: brand } = await db.from('brands').select('id, brand_kit').eq('slug', params.slug).maybeSingle();
  if (!brand) notFound();
  const { data: c } = await db.from('campaigns').select('id, subject, design, status').eq('id', params.id).eq('brand_id', brand.id).maybeSingle();
  if (!c) notFound();
  if (c.status !== 'draft' && c.status !== 'scheduled') redirect(`/b/${params.slug}/campaigns/${c.id}`);
  const { data: media } = await db.from('media_assets').select('id, name, url').eq('brand_id', brand.id).order('created_at', { ascending: false }).limit(100);
  return <EmailBuilder brandId={brand.id} target="campaign" id={c.id} subject={c.subject} kit={brand.brand_kit ?? {}} media={media ?? []}
    initial={(c.design as Design) ?? STARTERS.blank.build()} backHref={`/b/${params.slug}/campaigns/${c.id}`} />;
}
