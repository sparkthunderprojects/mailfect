'use client';
import { useState } from 'react';

type Props = { form: { id: string; title: string; description: string; button: string; collectName: boolean; redirect: string | null; consent: string; privacyUrl: string | null }; kit: { primary: string; text: string; font: string; radius: number; logo: string }; popup: boolean };

export function PublicForm({ form, kit, popup }: Props) {
  const [state, setState] = useState<{ kind: 'idle' | 'busy' | 'done' | 'err'; msg?: string }>({ kind: 'idle' });
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setState({ kind: 'busy' });
    const fd = new FormData(e.currentTarget);
    const r = await fetch(`/api/forms/${form.id}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(Object.fromEntries(fd.entries())) }).then((x) => x.json()).catch(() => ({ ok: false, error: 'Network problem. Please try again.' }));
    if (r.ok) {
      setState({ kind: 'done', msg: r.message });
      if (r.redirect) window.top!.location.href = r.redirect;
      if (popup) setTimeout(() => window.parent.postMessage('mailfect:close', '*'), 2500);
    } else setState({ kind: 'err', msg: r.error });
  };
  const input: React.CSSProperties = { width: '100%', padding: '11px 12px', border: '1px solid #d4d4d8', borderRadius: kit.radius, font: `15px ${kit.font}`, boxSizing: 'border-box', marginBottom: 10 };
  return (
    <div style={{ font: `15px/1.5 ${kit.font}`, color: kit.text, padding: 20, maxWidth: 440, margin: '0 auto' }}>
      <style>{'html,body{background:#fff!important}'}</style>
      {popup && <button aria-label="Close" onClick={() => window.parent.postMessage('mailfect:close', '*')} style={{ float: 'right', border: 0, background: 'none', fontSize: 22, cursor: 'pointer' }}>×</button>}
      {kit.logo && /* eslint-disable-next-line @next/next/no-img-element */ <img src={kit.logo} alt="" style={{ maxWidth: 140, display: 'block', margin: '0 auto 12px' }} />}
      {state.kind === 'done' ? <p style={{ fontSize: 18, textAlign: 'center' }}>{state.msg}</p> : (
        <form onSubmit={submit}>
          <h2 style={{ margin: '0 0 6px', font: `700 22px/1.25 ${kit.font}` }}>{form.title}</h2>
          {form.description && <p style={{ margin: '0 0 14px' }}>{form.description}</p>}
          {form.collectName && <input name="first_name" placeholder="First name" autoComplete="given-name" style={input} />}
          <input name="email" type="email" required placeholder="Email address" autoComplete="email" style={input} />
          <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ position: 'absolute', left: '-9999px', opacity: 0 }} />
          <button disabled={state.kind === 'busy'} style={{ width: '100%', padding: '12px', background: kit.primary, color: '#fff', border: 0, borderRadius: kit.radius, font: `600 16px ${kit.font}`, cursor: 'pointer' }}>{state.kind === 'busy' ? 'Please wait…' : form.button}</button>
          <p style={{ fontSize: 12, opacity: 0.75, margin: '10px 0 0' }}>{form.consent}{form.privacyUrl && <> <a href={form.privacyUrl} target="_blank" rel="noopener noreferrer" style={{ color: 'inherit' }}>Privacy policy</a>.</>}</p>
          {state.kind === 'err' && <p role="alert" style={{ color: '#b91c1c', margin: '10px 0 0' }}>{state.msg}</p>}
        </form>
      )}
    </div>
  );
}
