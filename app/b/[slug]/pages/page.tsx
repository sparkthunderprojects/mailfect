import Link from 'next/link';
import { notFound } from 'next/navigation';
import { sessionClient } from '@/lib/supabase';
import { optionalEnv } from '@/lib/env';
import { createPage, setPageStatus, makeHome, deletePage } from '@/app/growth-actions';
import { SubmitButton } from '@/components/submit-button';

export default async function Pages(
  props: { params: Promise<{ slug: string }>; searchParams: Promise<{ err?: string }> }
) {
  const searchParams = await props.searchParams;
  const params = await props.params;
  const db = sessionClient();
  const { data: brand } = await db.from('brands').select('id').eq('slug', params.slug).maybeSingle();
  if (!brand) notFound();
  const [{ data: pages }, { data: forms }] = await Promise.all([
    db.from('pages').select('id, title, slug, status, is_home').eq('brand_id', brand.id).order('created_at', { ascending: false }),
    db.from('forms').select('slug, name').eq('brand_id', brand.id),
  ]);
  const base = (optionalEnv('NEXT_PUBLIC_APP_URL') ?? '').replace(/\/$/, '');
  return (
    <>
      <h1>Landing pages</h1>
      <p className="muted">Build simple pages with the same drag-and-drop builder, put a sign-up form on them, and publish. Your home page lives at <code>/p/{params.slug}</code>; others at <code>/p/{params.slug}/&lt;slug&gt;</code>.</p>
      {searchParams.err === 'exists' && <p className="err">A page with that address already exists.</p>}
      {searchParams.err === 'nohtml' && <p className="err">Open the page in the builder and save it once before publishing.</p>}
      {(pages ?? []).map((p) => {
        const url = `${base}/p/${params.slug}${p.is_home ? '' : '/' + p.slug}`;
        return (
          <div key={p.id} className="card stack">
            <div className="row"><div><strong>{p.title}</strong> {p.is_home && <span className="pill">home</span>} <span className="pill">{p.status}</span><div className="muted">{url}</div></div>
              <div className="flex gap-2 flex-wrap">
                <Link href={`/b/${params.slug}/pages/${p.id}/design`}><button type="button" className="ghost">Edit design</button></Link>
                {p.status === 'published' ? <><a href={url} target="_blank" rel="noreferrer"><button type="button" className="ghost">View</button></a>
                  <form action={setPageStatus.bind(null, brand.id, params.slug, p.id, 'draft')}><SubmitButton className="ghost" pending="…">Unpublish</SubmitButton></form></>
                  : <form action={setPageStatus.bind(null, brand.id, params.slug, p.id, 'published')}><SubmitButton pending="Publishing…">Publish</SubmitButton></form>}
                {!p.is_home && <form action={makeHome.bind(null, brand.id, params.slug, p.id)}><SubmitButton className="ghost" pending="…">Make home page</SubmitButton></form>}
                <form action={deletePage.bind(null, brand.id, params.slug, p.id)}><SubmitButton className="ghost" pending="…">Delete</SubmitButton></form>
              </div></div>
            {p.status === 'published' && <div>{/* eslint-disable-next-line @next/next/no-img-element */}<img src={`/api/qr?u=${encodeURIComponent(url)}`} alt="QR code" width={96} height={96} style={{ background: '#fff', padding: 4, borderRadius: 6 }} /></div>}
          </div>
        );
      })}
      {!pages?.length && <p className="muted">No pages yet.</p>}
      <h2>New page</h2>
      <form action={createPage.bind(null, brand.id, params.slug)} className="card stack">
        <input name="title" placeholder="Page title" required />
        <input name="slug" placeholder="Address (optional, e.g. join)" />
        <label className="muted small">Put this sign-up form on the page<select name="form"><option value="">(none yet)</option>{(forms ?? []).map((f) => <option key={f.slug} value={f.slug}>{f.name}</option>)}</select></label>
        <label className="row" style={{ justifyContent: 'flex-start' }}><input type="checkbox" name="is_home" style={{ width: 'auto' }} /><span>Make this my home page</span></label>
        <SubmitButton pending="Creating…">Create and open builder</SubmitButton>
      </form>
    </>
  );
}
