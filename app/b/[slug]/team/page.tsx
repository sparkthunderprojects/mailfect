import { notFound } from 'next/navigation';
import { sessionClient, admin } from '@/lib/supabase';
import { myRole } from '@/lib/auth';
import { SubmitButton } from '@/components/submit-button';
import { inviteMember, revokeInvite, changeRole, removeMember } from '@/app/team-actions';

const DESC = { admin: 'Everything, including team, billing, API keys and integrations', editor: 'Create and send campaigns, manage contacts', viewer: 'Read-only: sees everything, changes nothing' };

export default async function Team(
  props: { params: Promise<{ slug: string }>; searchParams: Promise<{ err?: string; saved?: string; link?: string; mailed?: string }> }
) {
  const searchParams = await props.searchParams;
  const params = await props.params;
  const db = sessionClient();
  const { data: brand } = await db.from('brands').select('id, name').eq('slug', params.slug).maybeSingle();
  if (!brand) notFound();
  const role = await myRole(brand.id);
  const isAdmin = role === 'admin';
  const a = admin();
  const { data: members } = await a.from('brand_members').select('user_id, role').eq('brand_id', brand.id);
  const people = await Promise.all((members ?? []).map(async (m) => ({ ...m, email: (await a.auth.admin.getUserById(m.user_id)).data.user?.email ?? m.user_id })));
  const { data: invites } = isAdmin ? await db.from('brand_invites').select('id, email, role, expires_at').eq('brand_id', brand.id).is('accepted_at', null) : { data: [] };
  return (
    <>
      <h1>Team</h1>
      <p className="muted">Who can use {brand.name}. You are <b>{role}</b>.</p>
      {searchParams.err && <p className="err">{searchParams.err}</p>}
      {searchParams.saved && <p className="ok">Saved.</p>}
      {searchParams.link && <div className="card stack"><p className="ok">Invitation created{searchParams.mailed === '1' ? ' and emailed' : ''}. Copy this link now (it works once, for 7 days):</p><code style={{ overflowWrap: 'anywhere' }}>{searchParams.link}</code></div>}
      <div className="card"><table><thead><tr><th>Member</th><th>Role</th><th></th></tr></thead><tbody>
        {people.map((p) => (
          <tr key={p.user_id}><td>{p.email}</td>
            <td>{isAdmin ? <form action={changeRole.bind(null, brand.id, params.slug, p.user_id)} className="row" style={{ gap: 6 }}>
              <select name="role" defaultValue={p.role} style={{ maxWidth: 120 }}><option>admin</option><option>editor</option><option>viewer</option></select><SubmitButton pending="…" className="ghost">Change</SubmitButton></form> : p.role}</td>
            <td>{isAdmin && <form action={removeMember.bind(null, brand.id, params.slug, p.user_id)}><SubmitButton pending="…" className="ghost">Remove</SubmitButton></form>}</td></tr>))}
      </tbody></table></div>
      {isAdmin && (
        <>
          {(invites ?? []).length > 0 && <div className="card"><strong>Pending invitations</strong>
            {(invites ?? []).map((i) => <div key={i.id} className="row" style={{ padding: '4px 0' }}><span>{i.email} · {i.role} · expires {new Date(i.expires_at).toLocaleDateString()}</span>
              <form action={revokeInvite.bind(null, brand.id, params.slug, i.id)}><SubmitButton pending="…" className="ghost">Revoke</SubmitButton></form></div>)}</div>}
          <form action={inviteMember.bind(null, brand.id, params.slug)} className="card stack">
            <strong>Invite someone</strong>
            <input name="email" type="email" placeholder="Their email" required />
            <select name="role" defaultValue="editor">{(Object.keys(DESC) as (keyof typeof DESC)[]).map((r) => <option key={r} value={r}>{r} — {DESC[r]}</option>)}</select>
            <label className="row" style={{ justifyContent: 'flex-start' }}><input type="checkbox" name="send_email" defaultChecked style={{ width: 'auto' }} /><span className="small">Email them the invitation (otherwise just give you the link)</span></label>
            <SubmitButton pending="Inviting…">Create invitation</SubmitButton>
          </form>
        </>
      )}
    </>
  );
}
