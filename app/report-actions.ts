'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { admin } from '@/lib/supabase';
import { requireMember } from '@/lib/auth';
import { recordRevenue } from '@/lib/revenue';
import { COLS, type ColKey } from '@/lib/reports';

export async function recordSale(brandId: string, slug: string, form: FormData) {
  await requireMember(brandId, { audit: 'revenue.record' });
  const r = await recordRevenue(admin(), brandId, {
    email: String(form.get('email') ?? ''), amount: Number(form.get('amount')), currency: String(form.get('currency') || 'GBP'),
    order_ref: String(form.get('order_ref') ?? '').trim() || null,
  });
  revalidatePath(`/b/${slug}/reports`);
  if (!r.ok) redirect(`/b/${slug}/reports?tab=revenue&err=${encodeURIComponent(r.error)}`);
  redirect(`/b/${slug}/reports?tab=revenue&saved=${'duplicate' in r && r.duplicate ? 'duplicate' : r.campaign_id ? 'attributed' : 'unattributed'}`);
}

export async function saveReport(brandId: string, slug: string, form: FormData) {
  await requireMember(brandId);
  const name = String(form.get('name') ?? '').trim().slice(0, 80);
  const cols = form.getAll('cols').map(String).filter((c) => c in COLS) as ColKey[];
  const days = Math.min(Math.max(Number(form.get('days')) || 30, 1), 3650);
  if (!name || !cols.length) redirect(`/b/${slug}/reports?tab=custom&err=${encodeURIComponent('Give the report a name and pick at least one column')}`);
  const { data } = await admin().from('saved_reports').insert({ brand_id: brandId, name, config: { cols, days } }).select('id').single();
  revalidatePath(`/b/${slug}/reports`);
  redirect(`/b/${slug}/reports?tab=custom&report=${data?.id}&saved=1`);
}

export async function deleteReport(brandId: string, slug: string, id: string) {
  await requireMember(brandId);
  await admin().from('saved_reports').delete().eq('id', id).eq('brand_id', brandId);
  revalidatePath(`/b/${slug}/reports`);
  redirect(`/b/${slug}/reports?tab=custom`);
}
