import { notFound } from 'next/navigation';
import { admin } from '@/lib/supabase';

export const dynamic = 'force-dynamic';
type Q = { id: string; type: 'choice' | 'rating' | 'text'; label: string; options?: string[] };

export default async function SurveyPage(
  props: { params: Promise<{ brand: string; slug: string }>; searchParams: Promise<{ c?: string }> }
) {
  const searchParams = await props.searchParams;
  const params = await props.params;
  const db = admin();
  const { data: brand } = await db.from('brands').select('id, name, brand_kit').eq('slug', params.brand).maybeSingle();
  if (!brand) notFound();
  const { data: s } = await db.from('surveys').select('*').eq('brand_id', brand.id).eq('slug', params.slug).maybeSingle();
  if (!s || s.status === 'draft') notFound();
  const kit = (brand.brand_kit ?? {}) as { primary?: string; text?: string; font?: string };
  const primary = kit.primary ?? '#5b5bd6', font = kit.font ?? 'Arial, Helvetica, sans-serif';
  const box = { border: '1px solid #e4e4e7', borderRadius: 10, padding: 16, marginBottom: 14, background: '#fff' } as const;
  return (
    <main style={{ font: `16px/1.5 ${font}`, color: kit.text ?? '#1a1a1a', background: '#f4f4f5', minHeight: '100vh', padding: '32px 16px' }}>
      <div style={{ maxWidth: 560, margin: '0 auto' }}>
        <h1 style={{ margin: '0 0 6px' }}>{s.name}</h1>
        {s.intro && <p style={{ marginTop: 0 }}>{s.intro}</p>}
        {s.status === 'closed' ? <p>This survey is closed. Thank you for your interest.</p> : (
          <form method="post" action={`/api/surveys/${s.id}`}>
            {searchParams.c && <input type="hidden" name="c" value={searchParams.c} />}
            {(s.questions as Q[]).map((q) => (
              <fieldset key={q.id} style={box}>
                <legend style={{ fontWeight: 600, padding: '0 4px' }}>{q.label}</legend>
                {q.type === 'choice' && (q.options ?? []).map((o) => <label key={o} style={{ display: 'block', margin: '6px 0' }}><input type="radio" name={`q_${q.id}`} value={o} required /> {o}</label>)}
                {q.type === 'rating' && <div style={{ display: 'flex', gap: 14 }}>{[1, 2, 3, 4, 5].map((n) => <label key={n}><input type="radio" name={`q_${q.id}`} value={n} required /> {n}</label>)}</div>}
                {q.type === 'text' && <textarea name={`q_${q.id}`} rows={3} style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #d4d4d8', font: 'inherit', boxSizing: 'border-box' }} />}
              </fieldset>
            ))}
            <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ position: 'absolute', left: '-9999px' }} />
            <button style={{ background: primary, color: '#fff', border: 0, borderRadius: 8, padding: '12px 24px', font: `600 16px ${font}`, cursor: 'pointer' }}>Submit</button>
          </form>
        )}
      </div>
    </main>
  );
}
