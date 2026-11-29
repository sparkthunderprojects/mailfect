'use client';
import { useState, useTransition } from 'react';
import { saveJourney } from '@/app/journey-actions';
import type { Step } from '@/lib/journeys';

type Tpl = { id: string; name: string };
type J = { id: string; name: string; trigger_type: string; trigger_value: string; allow_reentry: boolean; status: string; steps: Step[] };
const rid = () => 's' + Math.random().toString(36).slice(2, 9);
const LABEL: Record<Step['type'], string> = { email: 'Send email', wait: 'Wait', branch: 'If / else', tag: 'Add or remove tag', end: 'End' };

export function JourneyEditor({ brandId, journey, templates }: { brandId: string; journey: J; templates: Tpl[] }) {
  const [name, setName] = useState(journey.name);
  const [tt, setTt] = useState(journey.trigger_type);
  const [tv, setTv] = useState(journey.trigger_value ?? '');
  const [re, setRe] = useState(journey.allow_reentry);
  const [steps, setSteps] = useState<Step[]>(journey.steps);
  const [status, setStatus] = useState(journey.status);
  const [msg, setMsg] = useState('');
  const [busy, start] = useTransition();

  const set = (i: number, s: Step) => setSteps(steps.map((x, k) => (k === i ? s : x)));
  const add = (type: Step['type']) => {
    const id = rid();
    const s: Step = type === 'email' ? { id, type, template_id: templates[0]?.id ?? '' } : type === 'wait' ? { id, type, amount: 1, unit: 'days' }
      : type === 'branch' ? { id, type, cond: 'opened_last', yes: 'next', no: 'end' } : type === 'tag' ? { id, type, action: 'add', tag: '' } : { id, type: 'end' };
    setSteps([...steps, s]);
  };
  const move = (i: number, j: number) => { if (j < 0 || j >= steps.length) return; const n = [...steps]; const [x] = n.splice(i, 1); n.splice(j, 0, x); setSteps(n); };
  const del = (i: number) => setSteps(steps.filter((_, k) => k !== i));
  const save = (next: 'draft' | 'active' | 'paused') => start(async () => {
    const r = await saveJourney(brandId, journey.id, { name, trigger_type: tt, trigger_value: tv, allow_reentry: re, steps, status: next });
    if (r.ok) { setStatus(next); setMsg(next === 'active' ? 'Saved. Journey is live.' : next === 'paused' ? 'Paused. People already inside wait until you resume.' : 'Saved as draft.'); } else setMsg(r.error ?? 'Could not save');
  });
  const targets = (i: number) => [{ v: 'next', l: 'Continue to the next step' }, { v: 'end', l: 'End the journey' }, ...steps.map((s, k) => ({ v: s.id, l: `Jump to step ${k + 1}: ${LABEL[s.type]}` })).filter((_, k) => k !== i)];

  return (
    <div className="stack">
      <div className="card stack">
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Journey name" />
        <div className="grid gap-2" style={{ gridTemplateColumns: '1fr 1fr' }}>
          <label className="muted small">Starts when
            <select value={tt} onChange={(e) => setTt(e.target.value)}>
              <option value="signup">A new contact signs up</option>
              <option value="event">An API event is received</option>
              <option value="tag">A contact gets a tag</option>
              <option value="manual">I add people manually</option>
            </select></label>
          {(tt === 'event' || tt === 'tag') && <label className="muted small">{tt === 'event' ? 'Event name' : 'Tag'}
            <input value={tv} onChange={(e) => setTv(e.target.value)} placeholder={tt === 'event' ? 'e.g. order.completed' : 'e.g. vip'} /></label>}
        </div>
        <label className="row" style={{ justifyContent: 'flex-start' }}><input type="checkbox" checked={re} onChange={(e) => setRe(e.target.checked)} style={{ width: 'auto' }} /><span className="small">Let people go through this journey more than once</span></label>
      </div>

      {steps.map((s, i) => (
        <div key={s.id} className="card stack" data-testid="journey-step">
          <div className="row"><strong>Step {i + 1}: {LABEL[s.type]}</strong>
            <span className="flex gap-1">
              <button type="button" className="ghost" onClick={() => move(i, i - 1)}>↑</button><button type="button" className="ghost" onClick={() => move(i, i + 1)}>↓</button>
              <button type="button" className="ghost" onClick={() => del(i)}>✕</button></span></div>
          {s.type === 'email' && (<select value={s.template_id} onChange={(e) => set(i, { ...s, template_id: e.target.value })}>
            <option value="">Choose a template…</option>{templates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select>)}
          {s.type === 'wait' && (<div className="flex gap-2"><input type="number" min={0} value={s.amount} onChange={(e) => set(i, { ...s, amount: Number(e.target.value) })} style={{ width: 90 }} />
            <select value={s.unit} onChange={(e) => set(i, { ...s, unit: e.target.value as 'days' })}><option>minutes</option><option>hours</option><option>days</option></select></div>)}
          {s.type === 'tag' && (<div className="flex gap-2"><select value={s.action} onChange={(e) => set(i, { ...s, action: e.target.value as 'add' })}><option value="add">Add tag</option><option value="remove">Remove tag</option></select>
            <input value={s.tag} onChange={(e) => set(i, { ...s, tag: e.target.value })} placeholder="tag" /></div>)}
          {s.type === 'branch' && (<div className="stack">
            <div className="flex gap-2"><select value={s.cond} onChange={(e) => set(i, { ...s, cond: e.target.value as 'opened_last' })}>
              <option value="opened_last">They opened the last email</option><option value="clicked_last">They clicked the last email</option><option value="has_tag">They have the tag…</option></select>
              {s.cond === 'has_tag' && <input value={s.value ?? ''} onChange={(e) => set(i, { ...s, value: e.target.value })} placeholder="tag" />}</div>
            <label className="muted small">If yes<select value={s.yes} onChange={(e) => set(i, { ...s, yes: e.target.value })}>{targets(i).map((t) => <option key={t.v} value={t.v}>{t.l}</option>)}</select></label>
            <label className="muted small">If no<select value={s.no} onChange={(e) => set(i, { ...s, no: e.target.value })}>{targets(i).map((t) => <option key={t.v} value={t.v}>{t.l}</option>)}</select></label></div>)}
        </div>
      ))}

      <div className="card"><span className="muted small">Add a step: </span>
        {(['email', 'wait', 'branch', 'tag', 'end'] as const).map((t) => <button key={t} type="button" className="ghost" onClick={() => add(t)} style={{ marginRight: 6 }}>{LABEL[t]}</button>)}</div>

      <div className="flex flex-wrap items-center gap-2">
        <button onClick={() => save('draft')} className="ghost" disabled={busy}>Save draft</button>
        {status === 'active' ? <button onClick={() => save('paused')} className="ghost" disabled={busy}>Pause</button> : null}
        <button onClick={() => save('active')} disabled={busy}>{status === 'active' ? 'Save changes' : status === 'paused' ? 'Resume' : 'Save & activate'}</button>
        <span className="pill">{status}</span><span className={msg.startsWith('Saved') || msg.startsWith('Paused') ? 'ok' : 'err'}>{busy ? 'Saving…' : msg}</span>
      </div>
    </div>
  );
}
