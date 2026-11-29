import { notFound } from 'next/navigation';
import { sessionClient } from '@/lib/supabase';
import { SubmitButton } from '@/components/submit-button';
import { sendSmsCampaign } from '@/app/sms-actions';
import { smsConfigured } from '@/lib/sms';

export default async function Sms(
  props: { params: Promise<{ slug: string }>; searchParams: Promise<{ err?: string; test?: string; sent?: string; failed?: string }> }
) {
  const searchParams = await props.searchParams;
  const params = await props.params;
  const db = sessionClient();
  const { data: brand } = await db.from('brands').select('id').eq('slug', params.slug).maybeSingle();
  if (!brand) notFound();
  const [{ count: ready }, { data: past }] = await Promise.all([
    db.from('contacts').select('id', { count: 'exact', head: true }).eq('brand_id', brand.id).eq('status', 'subscribed').eq('sms_consent', true).not('phone', 'is', null),
    db.from('sms_campaigns').select('id, name, body, recipient_count, sent_count, failed_count, created_at').eq('brand_id', brand.id).order('created_at', { ascending: false }).limit(20),
  ]);
  const on = smsConfigured();
  return (
    <>
      <h1>Text messages (SMS / MMS)</h1>
      {!on && <div className="card"><strong>Not connected yet.</strong><p className="muted small">Texting needs a Twilio account. Steps are on the <a href={`/b/${params.slug}/services`}>Connect services</a> page. Until then you can add phone numbers and consent to contacts, but nothing can be sent.</p></div>}
      {searchParams.err && <p className="err">{searchParams.err}</p>}
      {searchParams.test === 'ok' && <p className="ok">Test text sent.</p>}
      {searchParams.sent && <p className="ok">Sent {searchParams.sent}{searchParams.failed && searchParams.failed !== '0' ? `, ${searchParams.failed} failed` : ''}.</p>}
      <p className="muted small"><b>{ready ?? 0}</b> contacts can receive texts (subscribed, with a phone number and SMS consent ticked on their profile). Only people who agreed to <i>text</i> messages should be marked; email consent is not enough. "Reply STOP to opt out" is added automatically, and STOP replies switch people off. Avoid sending late at night.</p>
      <form action={sendSmsCampaign.bind(null, brand.id, params.slug)} className="card stack">
        <input name="name" placeholder="Name (for your records)" />
        <textarea name="body" rows={4} maxLength={480} placeholder="Hi {{first_name}}, our sale starts today: https://…" required />
        <input name="media_url" type="url" placeholder="Picture link for MMS (optional, https://…)" />
        <input name="test_phone" placeholder="Your mobile for a test, e.g. +447700900123" />
        <div className="row" style={{ justifyContent: 'flex-start', gap: 8 }}>
          <button type="submit" name="mode" value="test" className="ghost">Send test to my mobile</button>
          <SubmitButton pending="Sending…">Send to {ready ?? 0} contacts</SubmitButton>
        </div>
        <span className="muted small">The test button texts only the mobile number above. Pictures (MMS) work in the US and Canada.</span>
      </form>
      <div className="card"><strong>Past texts</strong><table><thead><tr><th>When</th><th>Name</th><th>Message</th><th>Sent</th><th>Failed</th></tr></thead><tbody>
        {(past ?? []).map((p) => <tr key={p.id}><td className="muted">{new Date(p.created_at).toLocaleString()}</td><td>{p.name}</td><td className="small">{p.body.slice(0, 80)}</td><td className="tnum">{p.sent_count}/{p.recipient_count}</td><td className="tnum">{p.failed_count}</td></tr>)}</tbody></table>
        {!(past ?? []).length && <p className="muted">None yet.</p>}</div>
    </>
  );
}
