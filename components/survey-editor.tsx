'use client';
import { useState, useTransition } from 'react';
import { saveSurvey } from '@/app/growth-actions';

type Q = { id: string; type: 'choice' | 'rating' | 'text'; label: string; options?: string[] };
type S = { id: string; name: string; intro: string; thank_you: string; status: 'draft' | 'open' | 'closed'; questions: Q[] };
const rid = () => 'q' + Math.random().toString(36).slice(2, 8);

export function SurveyEditor({ brandId, survey }: { brandId: string; survey: S }) {
  const [s, setS] = useState(survey);
  const [msg, setMsg] = useState('');
  const [busy, start] = useTransition();
  const setQ = (i: number, q: Q) => setS({ ...s, questions: s.questions.map((x, k) => (k === i ? q : x)) });
  const move = (i: number, j: number) => { if (j < 0 || j >= s.questions.length) return; const n = [...s.questions]; const [x] = n.splice(i, 1); n.splice(j, 0, x); setS({ ...s, questions: n }); };
  const add = (type: Q['type']) => setS({ ...s, questions: [...s.questions, { id: rid(), type, label: '', ...(type === 'choice' ? { options: ['Option 1', 'Option 2'] } : {}) }] });
  const save = (status: S['status']) => start(async () => {
    const r = await saveSurvey(brandId, s.id, { name: s.name, intro: s.intro, thank_you: s.thank_you, status, questions: s.questions });
    if (r.ok) { setS({ ...s, status }); setMsg(status === 'open' ? 'Saved. Survey is open.' : status === 'closed' ? 'Saved. Survey is closed.' : 'Saved as draft.'); } else setMsg(r.error ?? 'Could not save');
  });
  return (
    <div className="stack">
      <div className="card stack">
        <input value={s.name} onChange={(e) => setS({ ...s, name: e.target.value })} placeholder="Survey name" />
        <textarea rows={2} value={s.intro} onChange={(e) => setS({ ...s, intro: e.target.value })} placeholder="Intro shown above the questions (optional)" />
        <input value={s.thank_you} onChange={(e) => setS({ ...s, thank_you: e.target.value })} placeholder="Thank-you message" />
      </div>
      {s.questions.map((q, i) => (
        <div key={q.id} className="card stack" data-testid="survey-q">
          <div className="row"><strong>Question {i + 1} · {q.type === 'choice' ? 'Multiple choice' : q.type === 'rating' ? 'Rating 1-5' : 'Free text'}</strong>
            <span className="flex gap-1"><button type="button" className="ghost" onClick={() => move(i, i - 1)}>↑</button><button type="button" className="ghost" onClick={() => move(i, i + 1)}>↓</button>
              <button type="button" className="ghost" onClick={() => setS({ ...s, questions: s.questions.filter((_, k) => k !== i) })}>✕</button></span></div>
          <input value={q.label} onChange={(e) => setQ(i, { ...q, label: e.target.value })} placeholder="Question" />
          {q.type === 'choice' && <textarea rows={4} value={(q.options ?? []).join('\n')} onChange={(e) => setQ(i, { ...q, options: e.target.value.split('\n') })} placeholder="One option per line" />}
        </div>
      ))}
      <div className="card"><span className="muted small">Add a question: </span>
        <button type="button" className="ghost" onClick={() => add('choice')} style={{ marginRight: 6 }}>Multiple choice</button>
        <button type="button" className="ghost" onClick={() => add('rating')} style={{ marginRight: 6 }}>Rating</button>
        <button type="button" className="ghost" onClick={() => add('text')}>Free text</button></div>
      <div className="flex flex-wrap items-center gap-2">
        <button className="ghost" onClick={() => save('draft')} disabled={busy}>Save draft</button>
        {s.status === 'open' && <button className="ghost" onClick={() => save('closed')} disabled={busy}>Close survey</button>}
        <button onClick={() => save('open')} disabled={busy}>{s.status === 'open' ? 'Save changes' : 'Save & open'}</button>
        <span className="pill">{s.status}</span><span className={msg.startsWith('Saved') ? 'ok' : 'err'}>{busy ? 'Saving…' : msg}</span>
      </div>
    </div>
  );
}
