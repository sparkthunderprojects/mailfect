import { admin } from '@/lib/supabase';

const notFound = () => new Response('<!doctype html><meta charset="utf-8"><title>Not found</title><body style="font:16px Arial;text-align:center;margin-top:20vh"><h2>Page not found</h2>', { status: 404, headers: { 'content-type': 'text/html; charset=utf-8' } });

// Public landing pages / mini-site: /p/<brand> is the home page, /p/<brand>/<slug> any published page.
export async function GET(_: Request, props: { params: Promise<{ brand: string; slug?: string[] }> }) {
  const params = await props.params;
  const db = admin();
  const { data: brand } = await db.from('brands').select('id').eq('slug', params.brand).maybeSingle();
  if (!brand) return notFound();
  const slug = params.slug?.[0];
  let q = db.from('pages').select('html').eq('brand_id', brand.id).eq('status', 'published');
  q = slug ? q.eq('slug', slug) : q.order('is_home', { ascending: false }).order('created_at', { ascending: true }).limit(1);
  const { data } = await q.maybeSingle();
  if (!data?.html) return notFound();
  return new Response(data.html, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=30' } });
}
