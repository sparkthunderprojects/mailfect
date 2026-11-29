'use client';
import { useFormState } from 'react-dom';
import { aiWrite, type AiState } from '@/app/ai-actions';

const setVal = (sel: string, v: string) => {
  const el = document.querySelector(sel) as HTMLInputElement | HTMLTextAreaElement | null;
  if (!el) return;
  const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(el, v);
  el.dispatchEvent(new Event('input', { bubbles: true }));
};

// Fills the editor's own fields; nothing is saved until you press Save.
export function AiWriter({ brandId, enabled }: { brandId: string; enabled: boolean }) {
  const [s, action] = useFormState(aiWrite.bind(null, brandId), {} as AiState);
  return (
    <details className="card"><summary><strong>Write with AI</strong></summary>
      {!enabled && <p className="muted small">Not connected yet: add an Anthropic API key (see Connect services).</p>}
      <form action={action} className="stack">
        <textarea name="brief" rows={3} placeholder="What is this email about? Who is it for? Any facts to include (dates, links, offer)." disabled={!enabled} />
        <select name="tone" disabled={!enabled}><option>friendly</option><option>professional</option><option>playful</option><option>urgent but honest</option></select>
        <button disabled={!enabled}>Write a draft</button>
      </form>
      {s.error && <p className="err">{s.error}</p>}
      {s.subjects && (
        <div className="stack">
          <strong className="small">Subject lines (click to use)</strong>
          {s.subjects.map((t) => <button key={t} type="button" className="ghost" style={{ textAlign: 'left' }} onClick={() => setVal('input[name=subject]', t)}>{t}</button>)}
          <button type="button" onClick={() => setVal('textarea[name=html]', s.html!)}>Use this body in the editor</button>
          <span className="muted small">Review and edit before sending. Then press Save. Suggested button label: {s.cta ?? '—'}</span>
        </div>
      )}
    </details>
  );
}
