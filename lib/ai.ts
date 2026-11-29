import { optionalEnv } from './env';

export const aiConfigured = () => !!optionalEnv('ANTHROPIC_API_KEY');
export type AiDraft = { subjects: string[]; paragraphs: string[]; cta?: string };

// Asks Claude for subject lines and body copy and expects strict JSON back.
export async function writeEmail(a: { brand: string; brief: string; tone: string }): Promise<{ ok: true; draft: AiDraft } | { ok: false; error: string }> {
  const key = optionalEnv('ANTHROPIC_API_KEY');
  if (!key) return { ok: false, error: 'AI writing is not connected yet.' };
  const system = 'You write marketing emails for small brands. Reply with ONLY a JSON object: {"subjects": [5 distinct subject lines, each under 60 characters, no ALL CAPS, no exclamation marks], "paragraphs": [3 to 6 short paragraphs of plain text, no HTML, may use {{first_name}} once], "cta": "short button label"}. Be specific and honest; no false urgency, no spam phrases, no invented facts or discounts beyond the brief.';
  const user = `Brand: ${a.brand}\nTone: ${a.tone}\nWhat the email is about:\n${a.brief.slice(0, 2000)}`;
  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST', headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({ model: optionalEnv('ANTHROPIC_MODEL') ?? 'claude-sonnet-5-5', max_tokens: 1200, system, messages: [{ role: 'user', content: user }] }),
      signal: AbortSignal.timeout(45000),
    });
    const j = (await r.json()) as { content?: { type: string; text?: string }[]; error?: { message?: string } };
    if (!r.ok) return { ok: false, error: j.error?.message?.slice(0, 200) ?? `HTTP ${r.status}` };
    const text = j.content?.find((c) => c.type === 'text')?.text ?? '';
    const m = text.match(/\{[\s\S]*\}/);
    const d = m ? (JSON.parse(m[0]) as Partial<AiDraft>) : null;
    if (!d?.subjects?.length || !d.paragraphs?.length) return { ok: false, error: 'The AI answer was not in the expected shape. Try again.' };
    return { ok: true, draft: { subjects: d.subjects.slice(0, 5).map(String), paragraphs: d.paragraphs.slice(0, 8).map(String), cta: d.cta ? String(d.cta) : undefined } };
  } catch (e) { return { ok: false, error: (e as Error).message.slice(0, 200) }; }
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export const draftToHtml = (d: AiDraft) =>
  `<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:24px;color:#222;line-height:1.6">${d.paragraphs.map((p) => `<p>${esc(p)}</p>`).join('')}</div>`;
