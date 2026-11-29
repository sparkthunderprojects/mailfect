import Link from 'next/link';
import { notFound } from 'next/navigation';
import { sessionClient } from '@/lib/supabase';
import { optionalEnv } from '@/lib/env';
import { deleteSurvey } from '@/app/growth-actions';
import { SurveyEditor } from '@/components/survey-editor';
import { SubmitButton } from '@/components/submit-button';

type Q = { id: string; type: 'choice' | 'rating' | 'text'; label: string; options?: string[] };

export default async function SurveyAdmin(props: { params: Promise<{ slug: string; id: string }> }) {
  const params = await props.params;
  const db = sessionClient();
  const { data: brand } = await db.from('brands').select('id').eq('slug', params.slug).maybeSingle();
  if (!brand) notFound();
  const { data: s } = await db.from('surveys').select('*').eq('id', params.id).eq('brand_id', brand.id).maybeSingle();
  if (!s) notFound();
  const { data: resp } = await db.from('survey_responses').select('answers, created_at, contacts(email)').eq('survey_id', s.id).order('created_at', { ascending: false }).limit(2000);
  const base = (optionalEnv('NEXT_PUBLIC_APP_URL') ?? '').replace(/\/$/, '');
  const url = `${base}/survey/${params.slug}/${s.slug}`;
  const qs = s.questions as Q[];
  const answers = (id: string) => (resp ?? []).map((r) => (r.answers as Record<string, string>)[id]).filter(Boolean);
  return (
    <>
      <Link href={`/b/${params.slug}/surveys`} className="muted">← Surveys</Link>
      <h1>{s.name}</h1>
      <SurveyEditor brandId={brand.id} survey={{ id: s.id, name: s.name, intro: s.intro, thank_you: s.thank_you, status: s.status, questions: qs }} />

      <h2>Share it</h2>
      <div className="card stack">
        <label className="muted small">Survey link<input readOnly value={url} /></label>
        <p className="muted small" style={{ margin: 0 }}>Add <code>?c=</code> with a contact token to link answers to a contact, or just share the plain link.</p>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/api/qr?u=${encodeURIComponent(url)}`} alt="QR code" width={140} height={140} style={{ background: '#fff', padding: 6, borderRadius: 8 }} />
      </div>

      <h2>Results ({resp?.length ?? 0} responses)</h2>
      {qs.map((q) => {
        const a = answers(q.id);
        return (
          <div key={q.id} className="card stack">
            <strong>{q.label}</strong>
            {q.type === 'choice' && (q.options ?? []).map((o) => { const n = a.filter((x) => x === o).length; return <div key={o} className="row"><span>{o}</span><span className="muted">{n} ({a.length ? Math.round((n / a.length) * 100) : 0}%)</span></div>; })}
            {q.type === 'rating' && <div>{a.length ? <>Average <b>{(a.reduce((t, x) => t + Number(x), 0) / a.length).toFixed(1)}</b> / 5 from {a.length} answers · {[5, 4, 3, 2, 1].map((n) => `${n}★ ${a.filter((x) => x === String(n)).length}`).join(' · ')}</> : <span className="muted">No answers yet.</span>}</div>}
            {q.type === 'text' && (a.length ? a.slice(0, 20).map((t, i) => <div key={i} className="muted" style={{ borderTop: '1px solid var(--line, #eee)', paddingTop: 6 }}>{t}</div>) : <span className="muted">No answers yet.</span>)}
          </div>
        );
      })}
      <form action={deleteSurvey.bind(null, brand.id, params.slug, s.id)} style={{ marginTop: 24 }}><SubmitButton className="ghost" pending="Deleting…">Delete survey and responses</SubmitButton></form>
    </>
  );
}
