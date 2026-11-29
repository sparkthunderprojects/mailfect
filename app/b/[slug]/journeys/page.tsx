import Link from 'next/link';
import { notFound } from 'next/navigation';
import { sessionClient } from '@/lib/supabase';
import { createJourney, installPreset } from '@/app/journey-actions';
import { PRESETS } from '@/lib/journey-presets';
import { SubmitButton } from '@/components/submit-button';

export default async function Journeys(props: { params: Promise<{ slug: string }> }) {
  const params = await props.params;
  const db = sessionClient();
  const { data: brand } = await db.from('brands').select('id').eq('slug', params.slug).maybeSingle();
  if (!brand) notFound();
  const { data: journeys } = await db.from('journeys').select('id, name, status, trigger_type, trigger_value, steps').eq('brand_id', brand.id).order('created_at', { ascending: false });
  const { data: enr } = await db.from('journey_enrollments').select('journey_id, status').eq('brand_id', brand.id).limit(5000);
  const count = (id: string, st: string) => (enr ?? []).filter((e) => e.journey_id === id && e.status === st).length;
  return (
    <>
      <h1>Journeys</h1>
      <p className="muted">Multi-step automations: send emails, wait, branch on opens or clicks, and tag contacts. For one-off “event → email” rules see <Link href={`/b/${params.slug}/automations`}>Automations</Link>.</p>
      {(journeys ?? []).map((j) => (
        <Link key={j.id} href={`/b/${params.slug}/journeys/${j.id}`} className="card row" style={{ display: 'flex' }}>
          <div><strong>{j.name}</strong><div className="muted">{j.trigger_type}{j.trigger_value ? `: ${j.trigger_value}` : ''} · {(j.steps as unknown[]).length} steps</div></div>
          <span className="muted">{count(j.id, 'active')} in progress · {count(j.id, 'completed')} done · <span className="pill">{j.status}</span></span>
        </Link>
      ))}
      {!journeys?.length && <p className="muted">No journeys yet.</p>}

      <h2>Start from a ready-made journey</h2>
      <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(240px,1fr))' }}>
        {Object.entries(PRESETS).map(([key, p]) => (
          <form key={key} action={installPreset.bind(null, brand.id, params.slug, key)} className="card stack">
            <strong>{p.name}</strong><span className="muted small">{p.description}</span>
            <SubmitButton className="ghost" pending="Creating…">Use this journey</SubmitButton>
          </form>
        ))}
      </div>

      <h2>Build your own</h2>
      <form action={createJourney.bind(null, brand.id, params.slug)} className="card stack">
        <input name="name" placeholder="Journey name" required />
        <select name="trigger_type"><option value="signup">A new contact signs up</option><option value="event">An API event is received</option><option value="tag">A contact gets a tag</option><option value="manual">I add people manually</option></select>
        <input name="trigger_value" placeholder="Event name or tag (if applicable)" />
        <SubmitButton pending="Creating…">Create journey</SubmitButton>
      </form>
    </>
  );
}
