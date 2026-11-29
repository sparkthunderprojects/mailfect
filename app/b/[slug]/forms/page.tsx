import Link from 'next/link';
import { notFound } from 'next/navigation';
import { sessionClient } from '@/lib/supabase';
import { createForm } from '@/app/growth-actions';
import { SubmitButton } from '@/components/submit-button';

export default async function Forms(
  props: { params: Promise<{ slug: string }>; searchParams: Promise<{ err?: string }> }
) {
  const searchParams = await props.searchParams;
  const params = await props.params;
  const db = sessionClient();
  const { data: brand } = await db.from('brands').select('id').eq('slug', params.slug).maybeSingle();
  if (!brand) notFound();
  const { data: forms } = await db.from('forms').select('id, name, slug, status').eq('brand_id', brand.id).order('created_at', { ascending: false });
  const counts = await Promise.all((forms ?? []).map((f) => db.from('contacts').select('id', { count: 'exact', head: true }).eq('brand_id', brand.id).eq('source', `form:${f.slug}`)));
  return (
    <>
      <h1>Sign-up forms</h1>
      <p className="muted">Collect subscribers from a hosted page, a form embedded in any website, or a pop-up. New sign-ups can go into a list, get a tag, and start a journey.</p>
      {searchParams.err && <p className="err">A form with that name already exists.</p>}
      {(forms ?? []).map((f, i) => (
        <Link key={f.id} href={`/b/${params.slug}/forms/${f.id}`} className="card row" style={{ display: 'flex' }}>
          <div><strong>{f.name}</strong><div className="muted">/f/{params.slug}/{f.slug}</div></div>
          <span className="muted">{counts[i].count ?? 0} sign-ups · <span className="pill">{f.status}</span></span>
        </Link>
      ))}
      {!forms?.length && <p className="muted">No forms yet.</p>}
      <h2>New form</h2>
      <form action={createForm.bind(null, brand.id, params.slug)} className="card row">
        <input name="name" placeholder="Form name (e.g. Newsletter)" required style={{ flex: 1 }} />
        <SubmitButton pending="Creating…">Create form</SubmitButton>
      </form>
    </>
  );
}
