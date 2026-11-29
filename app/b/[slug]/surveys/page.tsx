import Link from 'next/link';
import { notFound } from 'next/navigation';
import { sessionClient } from '@/lib/supabase';
import { createSurvey } from '@/app/growth-actions';
import { SubmitButton } from '@/components/submit-button';

export default async function Surveys(
  props: { params: Promise<{ slug: string }>; searchParams: Promise<{ err?: string }> }
) {
  const searchParams = await props.searchParams;
  const params = await props.params;
  const db = sessionClient();
  const { data: brand } = await db.from('brands').select('id').eq('slug', params.slug).maybeSingle();
  if (!brand) notFound();
  const { data: surveys } = await db.from('surveys').select('id, name, slug, status').eq('brand_id', brand.id).order('created_at', { ascending: false });
  const counts = await Promise.all((surveys ?? []).map((s) => db.from('survey_responses').select('id', { count: 'exact', head: true }).eq('survey_id', s.id)));
  return (
    <>
      <h1>Surveys</h1>
      <p className="muted">Ask your audience questions with a hosted survey page you can link to from emails, pages or a QR code.</p>
      {searchParams.err && <p className="err">A survey with that name already exists.</p>}
      {(surveys ?? []).map((s, i) => (
        <Link key={s.id} href={`/b/${params.slug}/surveys/${s.id}`} className="card row" style={{ display: 'flex' }}>
          <div><strong>{s.name}</strong><div className="muted">/survey/{params.slug}/{s.slug}</div></div>
          <span className="muted">{counts[i].count ?? 0} responses · <span className="pill">{s.status}</span></span>
        </Link>
      ))}
      {!surveys?.length && <p className="muted">No surveys yet.</p>}
      <h2>New survey</h2>
      <form action={createSurvey.bind(null, brand.id, params.slug)} className="card row">
        <input name="name" placeholder="Survey name (e.g. Customer feedback)" required style={{ flex: 1 }} />
        <SubmitButton pending="Creating…">Create survey</SubmitButton>
      </form>
    </>
  );
}
