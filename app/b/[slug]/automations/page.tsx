import { notFound } from 'next/navigation';
import { sessionClient } from '@/lib/supabase';
import { saveAutomation } from '@/app/actions';

export default async function Automations(props: { params: Promise<{ slug: string }> }) {
  const params = await props.params;
  const db = sessionClient();
  const { data: brand } = await db.from('brands').select('id').eq('slug', params.slug).maybeSingle();
  if (!brand) notFound();
  const [automations, templates] = await Promise.all([
    db.from('automations').select('name, trigger_event, enabled, templates(name)').eq('brand_id', brand.id),
    db.from('templates').select('id, name').eq('brand_id', brand.id),
  ]);
  return (
    <>
      <h1>Automations</h1>
      {(automations.data ?? []).map((a, i) => (
        <div key={i} className="card row"><strong>{a.name}</strong>
          <span className="muted">on <code>{a.trigger_event}</code> → {(Array.isArray(a.templates) ? a.templates[0] : a.templates)?.name}</span></div>
      ))}
      <h2>New automation</h2>
      <form action={saveAutomation.bind(null, brand.id, params.slug)} className="card stack">
        <input name="name" placeholder="Name (e.g. Welcome email)" required />
        <input name="trigger_event" placeholder="Event name (e.g. user.signed_up)" required />
        <select name="template_id" required>{(templates.data ?? []).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select>
        <button>Save automation</button>
      </form>
    </>
  );
}
