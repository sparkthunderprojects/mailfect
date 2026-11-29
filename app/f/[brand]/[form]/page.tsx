import { notFound } from 'next/navigation';
import { admin } from '@/lib/supabase';
import { defaultConsent } from '@/lib/forms';
import { turnstileSiteKey } from '@/lib/turnstile';
import { PublicForm } from '@/components/public-form';

export const dynamic = 'force-dynamic';

// Hosted sign-up form. Also what the embed iframe and pop-up load.
export default async function HostedForm(
  props: { params: Promise<{ brand: string; form: string }>; searchParams: Promise<{ popup?: string }> }
) {
  const searchParams = await props.searchParams;
  const params = await props.params;
  const db = admin();
  const { data: brand } = await db.from('brands').select('id, name, brand_kit').eq('slug', params.brand).maybeSingle();
  if (!brand) notFound();
  const { data: f } = await db.from('forms').select('*').eq('brand_id', brand.id).eq('slug', params.form).maybeSingle();
  if (!f || f.status !== 'active') notFound();
  const kit = (brand.brand_kit ?? {}) as { primary?: string; text?: string; font?: string; logo_url?: string; radius?: number };
  return <PublicForm form={{ id: f.id, title: f.title, description: f.description, button: f.button_label, collectName: f.collect_name, redirect: f.redirect_url, consent: f.consent_text?.trim() || defaultConsent(brand.name), privacyUrl: f.privacy_url || null, siteKey: turnstileSiteKey() ?? null }}
    kit={{ primary: kit.primary ?? '#5b5bd6', text: kit.text ?? '#1a1a1a', font: kit.font ?? 'Arial, Helvetica, sans-serif', radius: kit.radius ?? 6, logo: kit.logo_url ?? '' }} popup={searchParams.popup === '1'} />;
}
