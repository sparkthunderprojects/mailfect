import Link from 'next/link';
import { notFound } from 'next/navigation';
import { sessionClient } from '@/lib/supabase';
import { createCampaign, sendCampaign, sendTestCampaign } from '@/app/actions';
import { SubmitButton } from '@/components/submit-button';
import { startCampaignFromStarter } from '@/app/builder-actions';
import { STARTERS } from '@/lib/starters';

export default async function Campaigns(
  props: { params: Promise<{ slug: string }>; searchParams: Promise<{ test?: string }> }
) {
  const searchParams = await props.searchParams;
  const params = await props.params;
  const db = sessionClient();
  const { data: brand } = await db.from('brands').select('id').eq('slug', params.slug).maybeSingle();
  if (!brand) notFound();
  const [campaigns, lists, segments] = await Promise.all([
    db.from('campaigns').select('id, name, status, recipient_count, subject, sent_at').eq('brand_id', brand.id).order('created_at', { ascending: false }),
    db.from('lists').select('id, name').eq('brand_id', brand.id),
    db.from('segments').select('id, name').eq('brand_id', brand.id),
  ]);
  return (
    <>
      <h1>Campaigns</h1>
      {searchParams.test === 'ok' && <p className="ok">Test email sent to your own address.</p>}
      {searchParams.test === 'err' && <p className="err">The test email couldn't be sent. Check the brand's sender details and Resend setup.</p>}
      {(campaigns.data ?? []).map((c) => (
        <div key={c.id} className="card row">
          <div><Link href={`/b/${params.slug}/campaigns/${c.id}`}><strong>{c.name}</strong></Link><div className="muted">{c.subject}</div></div>
          {c.status === 'draft'
            ? <div className="flex gap-2">
                <form action={sendTestCampaign.bind(null, brand.id, params.slug, c.id)}><SubmitButton pending="Sending…" className="ghost">Send test to me</SubmitButton></form>
                <form action={sendCampaign.bind(null, brand.id, params.slug, c.id)}><SubmitButton pending="Sending…">Send now</SubmitButton></form>
              </div>
            : <Link href={`/b/${params.slug}/campaigns/${c.id}`}><span className="pill">{c.status} · {c.recipient_count} · view report</span></Link>}
        </div>
      ))}
      {!campaigns.data?.length && <p className="muted">No campaigns yet.</p>}

      <h2>New campaign with the builder</h2>
      <form action={startCampaignFromStarter.bind(null, brand.id, params.slug)} className="card stack">
        <input name="name" placeholder="Campaign name" required />
        <select name="starter">{Object.entries(STARTERS).map(([k, st]) => <option key={k} value={k}>{st.name} - {st.description}</option>)}</select>
        <SubmitButton pending="Opening builder…">Design in builder</SubmitButton>
      </form>

      <h2>New campaign from HTML</h2>
      <form action={createCampaign.bind(null, brand.id, params.slug)} className="card stack">
        <input name="name" placeholder="Campaign name" required />
        <select name="audience"><option value="">All subscribed contacts</option>
          {(lists.data ?? []).length > 0 && <optgroup label="Lists">{(lists.data ?? []).map((l) => <option key={l.id} value={`list:${l.id}`}>{l.name}</option>)}</optgroup>}
          {(segments.data ?? []).length > 0 && <optgroup label="Segments">{(segments.data ?? []).map((l) => <option key={l.id} value={`segment:${l.id}`}>{l.name}</option>)}</optgroup>}</select>
        <input name="subject" placeholder="Subject" required />
        <textarea name="html" placeholder="HTML body. Merge tags: {{first_name}} {{email}} {{brand}}" required />
        <button>Save draft</button>
      </form>
    </>
  );
}
