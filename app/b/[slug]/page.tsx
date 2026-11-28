import Link from 'next/link';
import { notFound } from 'next/navigation';
import { sessionClient } from '@/lib/supabase';
import { addContact, createCampaign, createList, saveAutomation, saveTemplate, sendCampaign } from '@/app/actions';
import { ApiKeyForm } from './api-key-form';

export default async function BrandPage({ params }: { params: { slug: string } }) {
  const db = sessionClient();
  const { data: brand } = await db.from('brands').select('*').eq('slug', params.slug).maybeSingle();
  if (!brand) notFound();

  const [contacts, lists, templates, campaigns, automations, messages, keys] = await Promise.all([
    db.from('contacts').select('email, first_name, status, source, created_at').eq('brand_id', brand.id).order('created_at', { ascending: false }).limit(25),
    db.from('lists').select('id, name').eq('brand_id', brand.id),
    db.from('templates').select('id, name, subject, kind').eq('brand_id', brand.id),
    db.from('campaigns').select('id, name, status, recipient_count, subject').eq('brand_id', brand.id).order('created_at', { ascending: false }),
    db.from('automations').select('name, trigger_event, enabled, templates(name)').eq('brand_id', brand.id),
    db.from('messages').select('to_email, subject, kind, status, error, created_at').eq('brand_id', brand.id).order('created_at', { ascending: false }).limit(25),
    db.from('brand_api_keys').select('label, key_prefix, revoked_at').eq('brand_id', brand.id),
  ]);

  const b = brand.id, s = brand.slug;
  return (
    <main>
      <Link href="/" className="muted">← All brands</Link>
      <h1>{brand.name}</h1>
      <p className="muted">Sending as {brand.from_name} &lt;{brand.from_email}&gt;</p>

      <h2>Recent messages</h2>
      <div className="card"><table>
        <thead><tr><th>To</th><th>Subject</th><th>Type</th><th>Status</th></tr></thead>
        <tbody>{(messages.data ?? []).map((m, i) => (
          <tr key={i}><td>{m.to_email}</td><td>{m.subject}</td><td>{m.kind}</td>
            <td><span className="pill">{m.status}</span>{m.error && <span className="err"> {m.error}</span>}</td></tr>
        ))}</tbody>
      </table>{!messages.data?.length && <p className="muted">Nothing sent yet.</p>}</div>

      <h2>Templates</h2>
      {(templates.data ?? []).map((t) => (
        <div key={t.id} className="card row"><strong>{t.name}</strong><span className="muted">{t.kind} · {t.subject}</span></div>
      ))}
      <form action={saveTemplate.bind(null, b, s)} className="card stack">
        <input name="name" placeholder="Template name (e.g. Welcome)" required />
        <input name="subject" placeholder="Subject (merge tags ok: Welcome to {{brand}}, {{first_name}})" required />
        <select name="kind"><option value="transactional">Transactional (welcome, receipts)</option><option value="marketing">Marketing (newsletters)</option></select>
        <textarea name="html" placeholder="HTML body. Merge tags: {{first_name}} {{email}} {{brand}}" required />
        <button>Save template</button>
      </form>

      <h2>Automations</h2>
      {(automations.data ?? []).map((a, i) => (
        <div key={i} className="card row"><strong>{a.name}</strong>
          <span className="muted">on <code>{a.trigger_event}</code> → {(Array.isArray(a.templates) ? a.templates[0] : a.templates)?.name}</span></div>
      ))}
      <form action={saveAutomation.bind(null, b, s)} className="card stack">
        <input name="name" placeholder="Name (e.g. Welcome email)" required />
        <input name="trigger_event" placeholder="Event name (e.g. user.signed_up)" required />
        <select name="template_id" required>{(templates.data ?? []).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select>
        <button>Save automation</button>
      </form>

      <h2>Contacts</h2>
      <div className="card"><table>
        <thead><tr><th>Email</th><th>Name</th><th>Status</th><th>Source</th></tr></thead>
        <tbody>{(contacts.data ?? []).map((c, i) => (
          <tr key={i}><td>{c.email}</td><td>{c.first_name}</td><td><span className="pill">{c.status}</span></td><td>{c.source}</td></tr>
        ))}</tbody>
      </table></div>
      <form action={addContact.bind(null, b, s)} className="card stack">
        <input name="email" type="email" placeholder="Email" required />
        <input name="first_name" placeholder="First name" />
        <button>Add contact</button>
      </form>

      <h2>Lists</h2>
      <p className="muted">{(lists.data ?? []).map((l) => l.name).join(', ') || 'No lists yet.'}</p>
      <form action={createList.bind(null, b, s)} className="card stack">
        <input name="name" placeholder="List name (e.g. Newsletter)" required /><button>Create list</button>
      </form>

      <h2>Campaigns</h2>
      {(campaigns.data ?? []).map((c) => (
        <div key={c.id} className="card row">
          <div><strong>{c.name}</strong><div className="muted">{c.subject}</div></div>
          {c.status === 'draft'
            ? <form action={sendCampaign.bind(null, b, s, c.id)}><button>Send now</button></form>
            : <span className="pill">{c.status} · {c.recipient_count}</span>}
        </div>
      ))}
      <form action={createCampaign.bind(null, b, s)} className="card stack">
        <input name="name" placeholder="Campaign name" required />
        <select name="list_id"><option value="">All subscribed contacts</option>
          {(lists.data ?? []).map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select>
        <input name="subject" placeholder="Subject" required />
        <textarea name="html" placeholder="HTML body" required />
        <button>Save draft</button>
      </form>

      <h2>API keys</h2>
      <p className="muted">Other apps use these to send events: <code>POST /api/v1/events</code></p>
      {(keys.data ?? []).map((k, i) => (
        <div key={i} className="card row"><strong>{k.label}</strong><code>{k.key_prefix}…</code></div>
      ))}
      <div className="card"><ApiKeyForm brandId={b} /></div>
    </main>
  );
}
