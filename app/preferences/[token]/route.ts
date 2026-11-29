import { admin } from '@/lib/supabase';
import { verifyUnsubscribe } from '@/lib/tokens';

import { brandedPage, kitForContact, kitFrom, esc, tick, type Kit } from '@/lib/email-brand';

const page = (kit: Kit, title: string, body: string, status = 200) => brandedPage(kit, title, body, status);
const bad = () => page(kitFrom('Email', null), 'Link not valid', '<h1>Link not valid</h1><p>This link is not valid.</p>', 400);

export async function GET(_: Request, props: { params: Promise<{ token: string }> }) {
  const params = await props.params;
  const id = verifyUnsubscribe(params.token);
  if (!id) return bad();
  const kit = await kitForContact(id);
  const db = admin();
  const { data: c } = await db.from('contacts').select('email, brand_id, status').eq('id', id).maybeSingle();
  if (!c) return bad();
  const [{ data: lists }, { data: mine }] = await Promise.all([
    db.from('lists').select('id, name').eq('brand_id', c.brand_id).order('name'),
    db.from('list_contacts').select('list_id').eq('contact_id', id),
  ]);
  const have = new Set((mine ?? []).map((m) => m.list_id));
  const boxes = (lists ?? []).map((l) => `<label style="display:block;margin:8px 0"><input type="checkbox" name="lists" value="${l.id}" ${have.has(l.id) ? 'checked' : ''}> ${esc(l.name)}</label>`).join('');
  return page(kit, 'Email preferences', `<h1>Email preferences</h1><p class="muted">${esc(c.email)}</p>
<form method="post">${boxes || '<p>You are on our general list.</p>'}
<button name="do" value="save" style="margin-top:14px">Save preferences</button>
<p style="margin-top:18px"><button name="do" value="unsub" class="ghost">Unsubscribe from everything</button></p></form>`);
}

export async function POST(req: Request, props: { params: Promise<{ token: string }> }) {
  const params = await props.params;
  const id = verifyUnsubscribe(params.token);
  if (!id) return bad();
  const kit = await kitForContact(id);
  const db = admin();
  const form = await req.formData();
  if (form.get('do') === 'unsub') {
    await db.from('contacts').update({ status: 'unsubscribed', unsubscribed_at: new Date().toISOString() }).eq('id', id);
    return page(kit, "You're unsubscribed", `${tick}<h1>You're unsubscribed</h1><p>You won't receive any more emails from ${esc(kit.name)}.</p>`);
  }
  const { data: c } = await db.from('contacts').select('brand_id').eq('id', id).maybeSingle();
  if (!c) return bad();
  const { data: lists } = await db.from('lists').select('id').eq('brand_id', c.brand_id);
  const chosen = new Set(form.getAll('lists').map(String));
  const all = (lists ?? []).map((l) => l.id);
  const keep = all.filter((l) => chosen.has(l));
  const drop = all.filter((l) => !chosen.has(l));
  if (drop.length) await db.from('list_contacts').delete().eq('contact_id', id).in('list_id', drop);
  if (keep.length) await db.from('list_contacts').upsert(keep.map((l) => ({ list_id: l, contact_id: id })), { onConflict: 'list_id,contact_id', ignoreDuplicates: true });
  return page(kit, 'Preferences saved', `${tick}<h1>Preferences saved</h1><p>Thank you. Your choices are updated.</p>`);
}
