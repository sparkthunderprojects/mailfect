import Link from 'next/link';
import { notFound } from 'next/navigation';
import { sessionClient } from '@/lib/supabase';
import { enrollByEmail, deleteJourney } from '@/app/journey-actions';
import { JourneyEditor } from '@/components/journey-editor';
import { SubmitButton } from '@/components/submit-button';
import type { Step } from '@/lib/journeys';

export default async function JourneyPage(
  props: { params: Promise<{ slug: string; id: string }>; searchParams: Promise<{ enrolled?: string }> }
) {
  const searchParams = await props.searchParams;
  const params = await props.params;
  const db = sessionClient();
  const { data: brand } = await db.from('brands').select('id').eq('slug', params.slug).maybeSingle();
  if (!brand) notFound();
  const { data: j } = await db.from('journeys').select('*').eq('id', params.id).eq('brand_id', brand.id).maybeSingle();
  if (!j) notFound();
  const [{ data: templates }, { data: enr }, { data: recent }] = await Promise.all([
    db.from('templates').select('id, name').eq('brand_id', brand.id).order('name'),
    db.from('journey_enrollments').select('status').eq('journey_id', j.id).limit(5000),
    db.from('journey_enrollments').select('status, current_step, next_run_at, created_at, contacts(email)').eq('journey_id', j.id).order('created_at', { ascending: false }).limit(15),
  ]);
  const n = (st: string) => (enr ?? []).filter((e) => e.status === st).length;
  const steps = (j.steps ?? []) as Step[];
  const { count: sent } = await db.from('messages').select('id', { count: 'exact', head: true }).eq('journey_id', j.id);
  const stepNo = (id: string | null) => { const k = steps.findIndex((s) => s.id === id); return k >= 0 ? `step ${k + 1}` : '—'; };
  return (
    <>
      <Link href={`/b/${params.slug}/journeys`} className="muted">← Journeys</Link>
      <h1>{j.name}</h1>
      <div className="stats">
        <div className="stat"><span className="muted">In progress</span><b>{n('active')}</b></div>
        <div className="stat"><span className="muted">Completed</span><b>{n('completed')}</b></div>
        <div className="stat"><span className="muted">Left early</span><b>{n('exited')}</b></div>
        <div className="stat"><span className="muted">Emails sent</span><b>{sent ?? 0}</b></div>
      </div>
      <JourneyEditor brandId={brand.id} templates={templates ?? []} journey={{ id: j.id, name: j.name, trigger_type: j.trigger_type, trigger_value: j.trigger_value ?? '', allow_reentry: j.allow_reentry, status: j.status, steps }} />

      <h2>Add someone now</h2>
      {searchParams.enrolled === 'ok' && <p className="ok">Added. They will move on within a minute.</p>}
      {searchParams.enrolled === 'already' && <p className="err">That contact is already in this journey.</p>}
      {searchParams.enrolled === 'notfound' && <p className="err">No contact with that email, or the journey has no steps yet.</p>}
      <form action={enrollByEmail.bind(null, brand.id, params.slug, j.id)} className="card row">
        <input name="email" type="email" placeholder="contact@example.com" required style={{ flex: 1 }} />
        <SubmitButton className="ghost" pending="Adding…">Add to journey</SubmitButton>
      </form>

      <h2>Recent activity</h2>
      <div className="card"><table><thead><tr><th>Contact</th><th>Status</th><th>Now at</th><th>Next action</th></tr></thead>
        <tbody>{(recent ?? []).map((r, i) => { const c: any = Array.isArray(r.contacts) ? r.contacts[0] : r.contacts; return (
          <tr key={i}><td>{c?.email}</td><td><span className="pill">{r.status}</span></td><td>{r.status === 'active' ? stepNo(r.current_step) : '—'}</td><td className="muted">{r.status === 'active' ? new Date(r.next_run_at).toLocaleString() : ''}</td></tr>); })}</tbody></table>
        {!recent?.length && <p className="muted">Nobody has entered yet.</p>}</div>

      <form action={deleteJourney.bind(null, brand.id, params.slug, j.id)} style={{ marginTop: 24 }}><SubmitButton className="ghost" pending="Deleting…">Delete journey</SubmitButton></form>
    </>
  );
}
