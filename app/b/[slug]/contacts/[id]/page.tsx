import Link from 'next/link';
import { notFound } from 'next/navigation';
import { sessionClient } from '@/lib/supabase';
import { saveContact } from '@/app/actions';
import { SubmitButton } from '@/components/submit-button';

const ev: Record<string, string> = { 'email.delivered': 'Delivered', 'email.opened': 'Opened', 'email.clicked': 'Clicked', 'email.bounced': 'Bounced', 'email.complained': 'Marked as spam' };

export default async function ContactProfile(
  props: { params: Promise<{ slug: string; id: string }>; searchParams: Promise<{ saved?: string }> }
) {
  const searchParams = await props.searchParams;
  const params = await props.params;
  const db = sessionClient();
  const { data: brand } = await db.from('brands').select('id').eq('slug', params.slug).maybeSingle();
  if (!brand) notFound();
  const { data: c } = await db.from('contacts').select('*').eq('id', params.id).eq('brand_id', brand.id).maybeSingle();
  if (!c) notFound();
  const [{ data: lists }, { data: msgs }] = await Promise.all([
    db.from('list_contacts').select('lists(name)').eq('contact_id', c.id),
    db.from('messages').select('id, subject, kind, status, created_at, message_events(type, created_at)').eq('contact_id', c.id).order('created_at', { ascending: false }).limit(30),
  ]);
  const timeline = (msgs ?? []).flatMap((m: any) => [
    { at: m.created_at, text: `Sent “${m.subject}”`, tone: 'text-ink-1' },
    ...(m.message_events ?? []).map((e: any) => ({ at: e.created_at, text: `${ev[e.type] ?? e.type} — “${m.subject}”`, tone: e.type === 'email.bounced' || e.type === 'email.complained' ? 'text-danger' : 'text-success' })),
  ]).sort((a, b) => +new Date(b.at) - +new Date(a.at));
  const attrs = Object.entries((c.attributes ?? {}) as Record<string, unknown>).map(([k, v]) => `${k}=${v}`).join('\n');

  return (
    <div className="space-y-5">
      <div><Link href={`/b/${params.slug}/contacts`} className="text-[13px]">← All contacts</Link>
        <div className="mt-2 flex flex-wrap items-center gap-3"><h1>{c.email}</h1><span className="pill">{c.status}</span></div>
        <p className="mt-0.5 text-[13px] text-ink-2">Added {new Date(c.created_at).toLocaleDateString('en-GB')} · source: {c.source}{lists?.length ? ` · lists: ${lists.map((l: any) => l.lists?.name).join(', ')}` : ''}</p></div>
      {searchParams.saved && <p className="ok">Saved.</p>}
      <div className="grid gap-4 lg:grid-cols-2">
        <form action={saveContact.bind(null, brand.id, params.slug, c.id)} className="card stack !m-0">
          <h2 className="!m-0">Details</h2>
          <div className="grid gap-2 sm:grid-cols-2"><input name="first_name" placeholder="First name" defaultValue={c.first_name ?? ''} /><input name="last_name" placeholder="Last name" defaultValue={c.last_name ?? ''} /></div>
          <label className="grid gap-1.5 text-[12px] font-medium text-ink-2">Tags (comma separated)<input name="tags" defaultValue={(c.tags ?? []).join(', ')} placeholder="vip, newsletter" /></label>
          <label className="grid gap-1.5 text-[12px] font-medium text-ink-2">Mobile number (international format, for texts)<input name="phone" defaultValue={c.phone ?? ''} placeholder="+447700900123" /></label>
          <label className="row" style={{ justifyContent: 'flex-start' }}><input type="checkbox" name="sms_consent" defaultChecked={!!c.sms_consent} style={{ width: 'auto' }} /><span className="small">This person agreed to receive marketing text messages</span></label>
          <label className="grid gap-1.5 text-[12px] font-medium text-ink-2">Custom fields (one per line, key=value). Use them in emails as {'{{key}}'}<textarea name="attributes" defaultValue={attrs} className="!min-h-[110px]" placeholder={'company=Acme\ncity=London'} /></label>
          <SubmitButton>Save contact</SubmitButton>
        </form>
        <div className="card !m-0"><h2 className="!mt-0">Activity</h2>
          <ul className="max-h-[420px] space-y-3 overflow-y-auto">{timeline.map((t, i) => (
            <li key={i} className="flex gap-3 text-[13px]"><span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand" /><div><div className={t.tone}>{t.text}</div><div className="text-[11px] text-ink-3">{new Date(t.at).toLocaleString('en-GB')}</div></div></li>
          ))}</ul>{!timeline.length && <p className="text-[13px] text-ink-2">No emails sent to this contact yet.</p>}</div>
      </div>
    </div>
  );
}
