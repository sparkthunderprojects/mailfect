import { admin } from '@/lib/supabase';
import { verifyUnsubscribe } from '@/lib/tokens';
import { throttled } from '@/lib/forms';

const page = (msg: string, status = 200) => new Response(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Survey</title><body style="font:18px Arial,sans-serif;max-width:520px;margin:18vh auto;padding:0 20px;text-align:center">${msg}</body>`, { status, headers: { 'content-type': 'text/html; charset=utf-8' } });
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export async function POST(req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const ip = req.headers.get('cf-connecting-ip') ?? req.headers.get('x-forwarded-for') ?? 'unknown';
  if (throttled(ip, 20)) return page('Too many submissions. Please try again in a minute.', 429);
  const form = await req.formData();
  if (form.get('website')) return page('Thank you!'); // honeypot
  const db = admin();
  const { data: s } = await db.from('surveys').select('id, brand_id, status, thank_you, questions').eq('id', params.id).maybeSingle();
  if (!s || s.status !== 'open') return page('This survey is not open.', 404);
  const answers: Record<string, string> = {};
  for (const q of s.questions as { id: string; type: string; options?: string[] }[]) {
    let v = String(form.get(`q_${q.id}`) ?? '').trim().slice(0, 2000);
    if (q.type === 'choice' && !(q.options ?? []).includes(v)) v = '';
    if (q.type === 'rating' && !['1', '2', '3', '4', '5'].includes(v)) v = '';
    if (v) answers[q.id] = v;
  }
  if (!Object.keys(answers).length) return page('Please answer at least one question.', 400);
  const token = String(form.get('c') ?? '');
  const contactId = token ? verifyUnsubscribe(token) : null;
  let cid: string | null = null;
  if (contactId) { const { data: c } = await db.from('contacts').select('id').eq('id', contactId).eq('brand_id', s.brand_id).maybeSingle(); cid = c?.id ?? null; }
  await db.from('survey_responses').insert({ survey_id: s.id, brand_id: s.brand_id, contact_id: cid, answers });
  return page(`<h2>${esc(s.thank_you)}</h2>`);
}
