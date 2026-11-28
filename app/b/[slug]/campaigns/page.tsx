import Link from 'next/link';
import { notFound } from 'next/navigation';
import { sessionClient } from '@/lib/supabase';
import { createCampaign, sendCampaign } from '@/app/actions';
import { SubmitButton } from '@/components/submit-button';

export default async function Campaigns({ params }: { params: { slug: string } }) {
  const db = sessionClient();
  const { data: brand } = await db.from('brands').select('id').eq('slug', params.slug).maybeSingle();
  if (!brand) notFound();
  const [campaigns, lists] = await Promise.all([
    db.from('campaigns').select('id, name, status, recipient_count, subject, sent_at').eq('brand_id', brand.id).order('created_at', { ascending: false }),
    db.from('lists').select('id, name').eq('brand_id', brand.id),
  ]);
  return (
    <>
      <h1>Campaigns</h1>
      {(campaigns.data ?? []).map((c) => (
        <div key={c.id} className="card row">
          <div><Link href={`/b/${params.slug}/campaigns/${c.id}`}><strong>{c.name}</strong></Link><div className="muted">{c.subject}</div></div>
          {c.status === 'draft'
            ? <form action={sendCampaign.bind(null, brand.id, params.slug, c.id)}><SubmitButton pending="Sending…">Send now</SubmitButton></form>
            : <Link href={`/b/${params.slug}/campaigns/${c.id}`}><span className="pill">{c.status} · {c.recipient_count} · view report</span></Link>}
        </div>
      ))}
      {!campaigns.data?.length && <p className="muted">No campaigns yet.</p>}

      <h2>New campaign</h2>
      <form action={createCampaign.bind(null, brand.id, params.slug)} className="card stack">
        <input name="name" placeholder="Campaign name" required />
        <select name="list_id"><option value="">All subscribed contacts</option>
          {(lists.data ?? []).map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select>
        <input name="subject" placeholder="Subject" required />
        <textarea name="html" placeholder="HTML body. Merge tags: {{first_name}} {{email}} {{brand}}" required />
        <button>Save draft</button>
      </form>
    </>
  );
}
