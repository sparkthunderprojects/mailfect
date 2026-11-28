import { notFound } from 'next/navigation';
import { sessionClient } from '@/lib/supabase';
import { updateBrand } from '@/app/actions';
import { ApiKeyForm } from '../api-key-form';
import { SubmitButton } from '@/components/submit-button';

export default async function Settings({ params, searchParams }: { params: { slug: string }; searchParams: { saved?: string } }) {
  const db = sessionClient();
  const { data: brand } = await db.from('brands').select('*').eq('slug', params.slug).maybeSingle();
  if (!brand) notFound();
  const { data: keys } = await db.from('brand_api_keys').select('label, key_prefix, revoked_at').eq('brand_id', brand.id);
  return (
    <>
      <h1>Settings</h1>
      <h2>Sender details</h2>
      {searchParams.saved && <p className="ok">✓ Saved.</p>}
      <form action={updateBrand.bind(null, brand.id, params.slug)} className="card stack">
        <input name="from_name" defaultValue={brand.from_name} placeholder="From name" required />
        <input name="from_email" type="email" defaultValue={brand.from_email} placeholder="From address" required />
        <input name="reply_to" type="email" defaultValue={brand.reply_to ?? ''} placeholder="Reply-to (optional)" />
        <input name="physical_address" defaultValue={brand.physical_address ?? ''} placeholder="Postal address (required to send marketing email)" />
        <SubmitButton>Save</SubmitButton>
      </form>

      <h2>API keys</h2>
      <p className="muted">Other apps use these to send events: <code>POST /api/v1/events</code></p>
      {(keys ?? []).map((k, i) => (
        <div key={i} className="card row"><strong>{k.label}</strong><code>{k.key_prefix}…</code></div>
      ))}
      <div className="card"><ApiKeyForm brandId={brand.id} /></div>
    </>
  );
}
