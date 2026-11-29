import { notFound } from 'next/navigation';
import { sessionClient } from '@/lib/supabase';
import Link from 'next/link';
import { saveTemplate } from '@/app/actions';
import { startTemplateFromStarter, campaignFromTemplate } from '@/app/builder-actions';
import { STARTERS } from '@/lib/starters';
import { SubmitButton } from '@/components/submit-button';

export default async function Templates(props: { params: Promise<{ slug: string }> }) {
  const params = await props.params;
  const db = sessionClient();
  const { data: brand } = await db.from('brands').select('id').eq('slug', params.slug).maybeSingle();
  if (!brand) notFound();
  const { data: templates } = await db.from('templates').select('id, name, subject, kind, design').eq('brand_id', brand.id);
  return (
    <>
      <h1>Templates</h1>
      {(templates ?? []).map((t) => (
        <div key={t.id} className="card row">
          <div><strong>{t.name}</strong><div className="muted">{t.kind} · {t.subject}</div></div>
          <div className="flex gap-2">
            {t.design && <Link href={`/b/${params.slug}/templates/${t.id}/design`}><button type="button" className="ghost">Edit design</button></Link>}
            {t.kind === 'marketing' && <form action={campaignFromTemplate.bind(null, brand.id, params.slug, t.id)}><SubmitButton className="ghost" pending="Creating…">Use in new campaign</SubmitButton></form>}
          </div>
        </div>
      ))}
      <h2>Start from a design</h2>
      <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(220px,1fr))' }}>
        {Object.entries(STARTERS).map(([key, st]) => (
          <form key={key} action={startTemplateFromStarter.bind(null, brand.id, params.slug)} className="card stack">
            <input type="hidden" name="starter" value={key} />
            <strong>{st.name}</strong><span className="muted small">{st.description}</span>
            <input name="name" placeholder={`${st.name} template`} />
            <SubmitButton pending="Opening…" className="ghost">Open in builder</SubmitButton>
          </form>
        ))}
      </div>
      <h2>Save an HTML template</h2>
      <form action={saveTemplate.bind(null, brand.id, params.slug)} className="card stack">
        <input name="name" placeholder="Template name (e.g. Welcome)" required />
        <input name="subject" placeholder="Subject (merge tags ok: Welcome to {{brand}}, {{first_name}})" required />
        <select name="kind"><option value="transactional">Transactional (welcome, receipts)</option><option value="marketing">Marketing (newsletters)</option></select>
        <textarea name="html" placeholder="HTML body. Merge tags: {{first_name}} {{email}} {{brand}}" required />
        <button>Save template</button>
      </form>
    </>
  );
}
