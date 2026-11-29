import Link from 'next/link';
import { notFound } from 'next/navigation';
import { sessionClient } from '@/lib/supabase';
import { optionalEnv } from '@/lib/env';
import { updateForm, deleteForm } from '@/app/growth-actions';
import { SubmitButton } from '@/components/submit-button';

export default async function FormPage(
  props: { params: Promise<{ slug: string; id: string }>; searchParams: Promise<{ saved?: string }> }
) {
  const searchParams = await props.searchParams;
  const params = await props.params;
  const db = sessionClient();
  const { data: brand } = await db.from('brands').select('id').eq('slug', params.slug).maybeSingle();
  if (!brand) notFound();
  const { data: f } = await db.from('forms').select('*').eq('id', params.id).eq('brand_id', brand.id).maybeSingle();
  if (!f) notFound();
  const { data: lists } = await db.from('lists').select('id, name').eq('brand_id', brand.id);
  const base = (optionalEnv('NEXT_PUBLIC_APP_URL') ?? '').replace(/\/$/, '');
  const url = `${base}/f/${params.slug}/${f.slug}`;
  const field = { fontFamily: 'monospace', fontSize: 12 } as const;
  return (
    <>
      <Link href={`/b/${params.slug}/forms`} className="muted">← Forms</Link>
      <h1>{f.name}</h1>
      {searchParams.saved && <p className="ok">✓ Saved.</p>}
      <form action={updateForm.bind(null, brand.id, params.slug, f.id)} className="card stack">
        <input name="name" defaultValue={f.name} placeholder="Internal name" required />
        <input name="title" defaultValue={f.title} placeholder="Heading shown on the form" />
        <input name="description" defaultValue={f.description} placeholder="Short description (optional)" />
        <input name="button_label" defaultValue={f.button_label} placeholder="Button text" />
        <input name="success_message" defaultValue={f.success_message} placeholder="Message after signing up" />
        <input name="redirect_url" defaultValue={f.redirect_url ?? ''} placeholder="Redirect to this URL after signing up (optional)" />
        <label className="muted small">Add sign-ups to list<select name="list_id" defaultValue={f.list_id ?? ''}><option value="">(no list)</option>{(lists ?? []).map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select></label>
        <label className="muted small">Consent wording shown under the button (leave empty for the standard wording)<textarea name="consent_text" rows={2} defaultValue={f.consent_text ?? ''} placeholder="By subscribing you agree to receive emails from Knightverge. You can unsubscribe at any time." /></label>
        <input name="privacy_url" defaultValue={f.privacy_url ?? ''} placeholder="Privacy policy link (https://…) shown next to the wording" />
        <input name="tag" defaultValue={f.tag ?? ''} placeholder="Tag sign-ups with (optional, can start a journey)" />
        <label className="row" style={{ justifyContent: 'flex-start' }}><input type="checkbox" name="collect_name" defaultChecked={f.collect_name} style={{ width: 'auto' }} /><span>Ask for first name</span></label>
        <label className="muted small">Pop-up delay (seconds)<input name="popup_delay_seconds" type="number" min={0} max={120} defaultValue={f.popup_delay_seconds} /></label>
        <label className="muted small">Status<select name="status" defaultValue={f.status}><option value="active">Active</option><option value="paused">Paused (stops accepting sign-ups)</option></select></label>
        <SubmitButton>Save form</SubmitButton>
      </form>

      <h2>Share it</h2>
      <div className="card stack">
        <label className="muted small">Link to the hosted page<input readOnly value={url} /></label>
        <label className="muted small">Embed in your website (inline)<textarea readOnly rows={3} style={field} value={`<div data-mailfect-form></div>\n<script src="${base}/api/embed/${f.id}" data-mode="inline" async></script>`} /></label>
        <label className="muted small">Pop-up on your website (add before &lt;/body&gt;)<textarea readOnly rows={2} style={field} value={`<script src="${base}/api/embed/${f.id}" async></script>`} /></label>
        <div><span className="muted small">QR code for the hosted page</span><br />{/* eslint-disable-next-line @next/next/no-img-element */}<img src={`/api/qr?u=${encodeURIComponent(url)}`} alt="QR code" width={160} height={160} style={{ background: '#fff', padding: 6, borderRadius: 8 }} /></div>
      </div>
      <h2>Preview</h2>
      <iframe title="Form preview" src={`/f/${params.slug}/${f.slug}`} style={{ width: '100%', maxWidth: 520, height: 380, border: '1px solid var(--line, #ddd)', borderRadius: 8, background: '#fff' }} />
      <form action={deleteForm.bind(null, brand.id, params.slug, f.id)} style={{ marginTop: 24 }}><SubmitButton className="ghost" pending="Deleting…">Delete form</SubmitButton></form>
    </>
  );
}
