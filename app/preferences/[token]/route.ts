import { admin } from '@/lib/supabase';
import { verifyUnsubscribe } from '@/lib/tokens';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const page = (body: string) => new Response(
  `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Email preferences</title><body style="font:16px Arial,sans-serif;max-width:480px;margin:10vh auto;padding:0 20px">${body}</body>`,
  { headers: { 'content-type': 'text/html; charset=utf-8' } });

export async function GET(_: Request, props: { params: Promise<{ token: string }> }) {
  const params = await props.params;
  const id = verifyUnsubscribe(params.token);
  if (!id) return page('<h2>Link not valid</h2>');
  const db = admin();
  const { data: c } = await db.from('contacts').select('email, brand_id, status').eq('id', id).maybeSingle();
  if (!c) return page('<h2>Link not valid</h2>');
  const [{ data: lists }, { data: mine }] = await Promise.all([
    db.from('lists').select('id, name').eq('brand_id', c.brand_id).order('name'),
    db.from('list_contacts').select('list_id').eq('contact_id', id),
  ]);
  const have = new Set((mine ?? []).map((m) => m.list_id));
  const boxes = (lists ?? []).map((l) => `<label style="display:block;margin:8px 0"><input type="checkbox" name="lists" value="${l.id}" ${have.has(l.id) ? 'checked' : ''}> ${esc(l.name)}</label>`).join('');
  return page(`<h2>Email preferences</h2><p style="color:#666">${esc(c.email)}</p>
<form method="post">${boxes || '<p>You are on our general list.</p>'}
<button name="do" value="save" style="padding:10px 20px;font-size:16px;cursor:pointer;margin-top:12px">Save preferences</button>
<button name="do" value="unsub" style="padding:10px 20px;font-size:16px;cursor:pointer;margin-top:12px;margin-left:8px;background:#fff;border:1px solid #ccc">Unsubscribe from everything</button></form>`);
}

export async function POST(req: Request, props: { params: Promise<{ token: string }> }) {
  const params = await props.params;
  const id = verifyUnsubscribe(params.token);
  if (!id) return page('<h2>Link not valid</h2>');
  const db = admin();
  const form = await req.formData();
  if (form.get('do') === 'unsub') {
    await db.from('contacts').update({ status: 'unsubscribed', unsubscribed_at: new Date().toISOString() }).eq('id', id);
    return page("<h2>You're unsubscribed</h2><p>You won't receive any more marketing emails.</p>");
  }
  const { data: c } = await db.from('contacts').select('brand_id').eq('id', id).maybeSingle();
  if (!c) return page('<h2>Link not valid</h2>');
  const { data: lists } = await db.from('lists').select('id').eq('brand_id', c.brand_id);
  const chosen = new Set(form.getAll('lists').map(String));
  const all = (lists ?? []).map((l) => l.id);
  const keep = all.filter((l) => chosen.has(l));
  const drop = all.filter((l) => !chosen.has(l));
  if (drop.length) await db.from('list_contacts').delete().eq('contact_id', id).in('list_id', drop);
  if (keep.length) await db.from('list_contacts').upsert(keep.map((l) => ({ list_id: l, contact_id: id })), { onConflict: 'list_id,contact_id', ignoreDuplicates: true });
  return page('<h2>Preferences saved</h2><p>Thank you.</p>');
}
