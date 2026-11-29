import Link from 'next/link';
import { notFound } from 'next/navigation';
import { sessionClient } from '@/lib/supabase';
import { addContact, deleteContact, importContacts, tagInactive } from '@/app/actions';

const PAGE = 50;
const MSG: Record<string, string> = {
  consent: 'Tick the consent box to import.', nofile: 'Choose a CSV file.', toobig: 'File is over 5 MB.',
  empty: 'That file has no rows.', noemail: 'No "email" column found in the header row.',
};

export default async function Contacts(
  props: {
    params: Promise<{ slug: string }>;
    searchParams: Promise<{ tagged?: string; q?: string; tag?: string; status?: string; page?: string; import?: string; n?: string; bad?: string }>;
  }
) {
  const searchParams = await props.searchParams;
  const params = await props.params;
  const db = sessionClient();
  const { data: brand } = await db.from('brands').select('id').eq('slug', params.slug).maybeSingle();
  if (!brand) notFound();
  const page = Math.max(1, Number(searchParams.page) || 1);
  const q = (searchParams.q ?? '').trim().replace(/[%,()]/g, '');
  const status = searchParams.status ?? '';

  let query = db.from('contacts').select('id, email, first_name, last_name, status, source, tags, created_at', { count: 'exact' })
    .eq('brand_id', brand.id).order('created_at', { ascending: false }).range((page - 1) * PAGE, page * PAGE - 1);
  if (q) query = query.or(`email.ilike.%${q}%,first_name.ilike.%${q}%,last_name.ilike.%${q}%`);
  if (status) query = query.eq('status', status);
  const tag = (searchParams.tag ?? '').trim().toLowerCase();
  if (tag) query = query.contains('tags', [tag]);
  const { data: rows, count } = await query;
  const pages = Math.max(1, Math.ceil((count ?? 0) / PAGE));
  const qs = (p: number) => `?${new URLSearchParams({ ...(q && { q }), ...(status && { status }), page: String(p) })}`;
  const imp = searchParams.import;

  return (
    <>
      <div className="row"><h1>Contacts</h1>
        <a href={`/b/${params.slug}/contacts/export${status ? `?status=${status}` : ''}`}><button className="ghost">Export CSV</button></a></div>
      <p className="muted">{count ?? 0} matching</p>

      {imp === 'ok' && <p className="ok">Imported {searchParams.n} contacts{Number(searchParams.bad) ? ` (${searchParams.bad} invalid rows skipped)` : ''}. Existing contacts were left untouched.</p>}
      {searchParams.tagged && <p className="ok">Tagged {searchParams.tagged} inactive contacts with “inactive”.</p>}
      {imp && imp !== 'ok' && <p className="err">{MSG[imp] ?? 'Import failed.'}</p>}

      <form className="filters card" method="get">
        <input name="q" placeholder="Search email or name" defaultValue={q} />
        <input name="tag" placeholder="Tag" defaultValue={tag} />
        <select name="status" defaultValue={status}>
          <option value="">All statuses</option><option value="subscribed">Subscribed</option><option value="pending">Pending confirmation</option>
          <option value="unsubscribed">Unsubscribed</option><option value="bounced">Bounced</option><option value="complained">Complained</option>
        </select>
        <button>Search</button>
      </form>

      <div className="card"><table>
        <thead><tr><th>Email</th><th>Name</th><th>Status</th><th>Tags</th><th>Source</th><th /></tr></thead>
        <tbody>{(rows ?? []).map((c) => (
          <tr key={c.id}>
            <td><Link href={`/b/${params.slug}/contacts/${c.id}`}>{c.email}</Link></td><td>{[c.first_name, c.last_name].filter(Boolean).join(' ')}</td>
            <td><span className="pill">{c.status}</span></td><td>{(c.tags ?? []).map((t: string) => <span key={t} className="pill mr-1">{t}</span>)}</td><td className="muted">{c.source}</td>
            <td><form action={deleteContact.bind(null, brand.id, params.slug, c.id)}><button className="ghost">Delete</button></form></td>
          </tr>
        ))}</tbody>
      </table>{!rows?.length && <p className="muted">No contacts found.</p>}</div>

      <div className="pager">
        {page > 1 && <Link href={qs(page - 1)}>← Previous</Link>}
        <span className="muted">Page {page} of {pages}</span>
        {page < pages && <Link href={qs(page + 1)}>Next →</Link>}
      </div>

      <form action={tagInactive.bind(null, brand.id, params.slug)} className="card row">
        <span className="muted">Tag subscribers who haven't opened in the last</span>
        <input name="days" type="number" min={1} defaultValue={90} style={{ width: 90 }} /><span className="muted">days as “inactive”</span>
        <button className="ghost">Tag inactive</button>
      </form>

      <h2>Import contacts</h2>
      <form action={importContacts.bind(null, brand.id, params.slug)} className="card stack">
        <p className="muted" style={{ margin: 0 }}>CSV with an <code>email</code> header; optional <code>first_name</code>, <code>last_name</code>. Duplicates and already-unsubscribed contacts are never overwritten or re-subscribed.</p>
        <input type="file" name="file" accept=".csv,text/csv" />
        <textarea name="paste" rows={4} placeholder="…or paste emails here, one per line (optional: email, first name, last name)" />
        <input name="list_name" placeholder="Add to list (optional, created if new)" />
        <label className="row" style={{ justifyContent: 'flex-start' }}>
          <input type="checkbox" name="consent" style={{ width: 'auto' }} />
          <span>I confirm these people gave permission to receive email from this brand.</span>
        </label>
        <button>Import</button>
      </form>

      <h2>Add one contact</h2>
      <form action={addContact.bind(null, brand.id, params.slug)} className="card stack">
        <input name="email" type="email" placeholder="Email" required />
        <input name="first_name" placeholder="First name" />
        <button>Add contact</button>
      </form>
    </>
  );
}
