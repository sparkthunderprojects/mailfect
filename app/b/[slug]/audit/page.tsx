import { notFound } from 'next/navigation';
import { sessionClient } from '@/lib/supabase';
import { myRole } from '@/lib/auth';

export default async function Audit(props: { params: Promise<{ slug: string }> }) {
  const params = await props.params;
  const db = sessionClient();
  const { data: brand } = await db.from('brands').select('id').eq('slug', params.slug).maybeSingle();
  if (!brand) notFound();
  if ((await myRole(brand.id)) !== 'admin') return <><h1>Audit log</h1><p className="muted">Only admins can see the audit log.</p></>;
  const { data } = await db.from('audit_log').select('id, actor_email, action, detail, created_at').eq('brand_id', brand.id).order('created_at', { ascending: false }).limit(200);
  return (
    <>
      <h1>Audit log</h1>
      <p className="muted">Who changed what, newest first (last 200).</p>
      <div className="card" style={{ overflowX: 'auto' }}><table><thead><tr><th>When</th><th>Who</th><th>Action</th><th>Details</th></tr></thead>
        <tbody>{(data ?? []).map((r) => <tr key={r.id}><td className="muted">{new Date(r.created_at).toLocaleString()}</td><td>{r.actor_email}</td><td><code>{r.action}</code></td><td className="small muted" style={{ overflowWrap: 'anywhere' }}>{Object.keys(r.detail ?? {}).length ? JSON.stringify(r.detail) : ''}</td></tr>)}</tbody></table>
        {!(data ?? []).length && <p className="muted">Nothing recorded yet.</p>}</div>
    </>
  );
}
