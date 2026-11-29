import { notFound } from 'next/navigation';
import { sessionClient } from '@/lib/supabase';
import { myRole } from '@/lib/auth';
import { SubmitButton } from '@/components/submit-button';
import { setWebPublic } from '@/app/social-actions';

export default async function Social(props: { params: Promise<{ slug: string }> }) {
  const params = await props.params;
  const db = sessionClient();
  const { data: brand } = await db.from('brands').select('id, name').eq('slug', params.slug).maybeSingle();
  if (!brand) notFound();
  const isAdmin = (await myRole(brand.id)) === 'admin';
  const { data: camps } = await db.from('campaigns').select('id, name, subject, sent_at, web_public').eq('brand_id', brand.id).eq('status', 'sent').order('sent_at', { ascending: false }).limit(30);
  const app = (process.env['NEXT_PUBLIC_APP_URL'] ?? '').replace(/\/$/, '');
  const enc = encodeURIComponent;
  return (
    <>
      <h1>Social & ads</h1>
      <h2>Share a campaign on social media</h2>
      <p className="muted small">Turn on a public web page for a sent campaign, then share its link. Anyone with the link can read it, so only switch on emails you are happy to make public. Posting straight to your social accounts needs each network's own approval process; these share buttons open the network with the link ready to post.</p>
      <div className="card" style={{ overflowX: 'auto' }}><table><thead><tr><th>Campaign</th><th>Web page</th><th>Share</th></tr></thead><tbody>
        {(camps ?? []).map((c) => { const url = `${app}/c/${params.slug}/${c.id}`; return (
          <tr key={c.id}><td>{c.name}<div className="muted small">{c.sent_at?.slice(0, 10)}</div></td>
            <td>{c.web_public ? <a href={url} target="_blank" rel="noreferrer">Public ↗</a> : <span className="muted">Private</span>}{isAdmin && <form action={setWebPublic.bind(null, brand.id, params.slug, c.id, !c.web_public)}><SubmitButton pending="…" className="ghost">{c.web_public ? 'Make private' : 'Make public'}</SubmitButton></form>}</td>
            <td>{c.web_public ? <span className="small">
              <a href={`https://www.facebook.com/sharer/sharer.php?u=${enc(url)}`} target="_blank" rel="noreferrer">Facebook</a> · <a href={`https://twitter.com/intent/tweet?url=${enc(url)}&text=${enc(c.subject.replace(/\{\{.*?\}\}/g, '').trim())}`} target="_blank" rel="noreferrer">X</a> · <a href={`https://www.linkedin.com/sharing/share-offsite/?url=${enc(url)}`} target="_blank" rel="noreferrer">LinkedIn</a> · <a href={`https://wa.me/?text=${enc(url)}`} target="_blank" rel="noreferrer">WhatsApp</a></span> : <span className="muted small">—</span>}</td></tr>
        ); })}
      </tbody></table>{!(camps ?? []).length && <p className="muted">Send a campaign first.</p>}</div>

      <h2>Reach your subscribers with ads</h2>
      <div className="card stack">
        <p className="small">Download your subscribers as a <b>hashed</b> audience file (emails are lowercased and turned into SHA-256 fingerprints, so the real addresses never leave Sparkcampaign). Upload it to Meta (Facebook & Instagram) as a Custom Audience, or to Google Ads as a Customer Match list, to show ads to the same people or to find lookalikes.</p>
        <p className="muted small">Only upload people who agreed to hear from you, and make sure your privacy policy says you use their details for advertising. Each network's terms apply.</p>
        <a href={`/b/${params.slug}/contacts/export-ads`}><button type="button">Download hashed audience (CSV)</button></a>
      </div>

      <h2>Postcards and printed mail</h2>
      <div className="card stack">
        <p className="small">Store each person's address as custom fields on their contact profile: <code>address_line1</code>, <code>address_line2</code>, <code>city</code>, <code>region</code>, <code>postcode</code>, <code>country</code> (one per line, key=value). Then download mailing labels to give to a print or mail-merge service.</p>
        <p className="muted small">Sparkcampaign does not send postcards itself: that needs an account with a print-mail service (see Connect services). Check you have a lawful basis to post to people.</p>
        <a href={`/b/${params.slug}/contacts/export-labels`}><button type="button" className="ghost">Download mailing labels (CSV)</button></a>
      </div>
    </>
  );
}
