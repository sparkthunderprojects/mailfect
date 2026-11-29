'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { admin } from '@/lib/supabase';
import { requireMember } from '@/lib/auth';

export async function setWebPublic(brandId: string, slug: string, campaignId: string, on: boolean) {
  await requireMember(brandId, { role: 'admin', audit: on ? 'campaign.make_public' : 'campaign.make_private', detail: { campaignId } });
  await admin().from('campaigns').update({ web_public: on }).eq('id', campaignId).eq('brand_id', brandId).eq('status', 'sent');
  revalidatePath(`/b/${slug}/social`);
  redirect(`/b/${slug}/social`);
}
