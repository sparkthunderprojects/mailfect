import { admin } from '@/lib/supabase';
import { merge } from '@/lib/render';


// Public "view in your browser" copy of a sent campaign. Only campaigns an admin switched to public are visible.
export async function GET(_: Request, props: { params: Promise<{ brand: string; id: string }> }) {
  const params = await props.params;
  const db = admin();
  const { data: b } = await db.from('brands').select('id, name').eq('slug', params.brand).maybeSingle();
  if (!b || !/^[0-9a-f-]{36}$/.test(params.id)) return new Response('Not found', { status: 404 });
  const { data: c } = await db.from('campaigns').select('subject, html').eq('id', params.id).eq('brand_id', b.id).eq('status', 'sent').eq('web_public', true).maybeSingle();
  if (!c) return new Response('Not found', { status: 404 });
  const body = merge(c.html, { first_name: 'there', last_name: '', email: '', brand: b.name });
  const title = merge(c.subject, { first_name: 'there', brand: b.name }, false).replace(/[<>&"]/g, '');
  const html = /<html[\s>]/i.test(body) ? body : `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><meta property="og:title" content="${title}"></head><body style="margin:0;background:#f4f4f5">${body}</body></html>`;
  return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=300', 'x-frame-options': 'SAMEORIGIN', 'content-security-policy': "default-src 'none'; img-src https: data:; style-src 'unsafe-inline'; font-src https: data:" } });
}
