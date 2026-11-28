import { notFound } from 'next/navigation';
import { sessionClient } from '@/lib/supabase';
import { saveTemplate } from '@/app/actions';

export default async function Templates({ params }: { params: { slug: string } }) {
  const db = sessionClient();
  const { data: brand } = await db.from('brands').select('id').eq('slug', params.slug).maybeSingle();
  if (!brand) notFound();
  const { data: templates } = await db.from('templates').select('id, name, subject, kind').eq('brand_id', brand.id);
  return (
    <>
      <h1>Templates</h1>
      {(templates ?? []).map((t) => (
        <div key={t.id} className="card row"><strong>{t.name}</strong><span className="muted">{t.kind} · {t.subject}</span></div>
      ))}
      <h2>Save template</h2>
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
