'use client';
import { useMemo, useRef, useState, useTransition } from 'react';
import { BLOCKS, newBlock, renderDesign, type Block, type BlockType, type Design, type Field, type Kit } from '@/lib/builder';
import { saveDesign, uploadMedia, type Media } from '@/app/builder-actions';

type Props = { brandId: string; target: 'campaign' | 'template' | 'page'; id: string; initial: Design; subject: string; kit: Kit; media: Media[]; backHref: string };
const ORDER: BlockType[] = ['logo', 'heading', 'text', 'image', 'button', 'columns', 'product', 'rss', 'social', 'divider', 'spacer', 'form', 'html'];

export function EmailBuilder({ brandId, target, id, initial, subject: s0, kit, media: m0, backHref }: Props) {
  const [blocks, setBlocks] = useState<Block[]>(initial.blocks);
  const [subject, setSubject] = useState(s0);
  const [sel, setSel] = useState<string | null>(initial.blocks[0]?.id ?? null);
  const [mobile, setMobile] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [msg, setMsg] = useState('');
  const [media, setMedia] = useState<Media[]>(m0);
  const [picker, setPicker] = useState<((url: string) => void) | null>(null);
  const [saving, start] = useTransition();
  const dragFrom = useRef<number | null>(null);

  const html = useMemo(() => renderDesign({ blocks }, kit, { preview: true }), [blocks, kit]);
  const current = blocks.find((b) => b.id === sel) ?? null;
  const change = (next: Block[]) => { setBlocks(next); setDirty(true); setMsg(''); };
  const insert = (type: BlockType, at = blocks.length) => { const nb = newBlock(type); const n = [...blocks]; n.splice(at, 0, nb); change(n); setSel(nb.id); };
  const move = (i: number, j: number) => { if (j < 0 || j >= blocks.length) return; const n = [...blocks]; const [x] = n.splice(i, 1); n.splice(j, 0, x); change(n); };
  const patch = (bid: string, key: string, v: string) => change(blocks.map((b) => (b.id === bid ? { ...b, p: { ...b.p, [key]: v } } : b)));
  const setTag = (bid: string, v: string) => change(blocks.map((b) => (b.id === bid ? { ...b, show_tag: v || undefined } : b)));
  const dup = (i: number) => { const c = { ...blocks[i], id: newBlock('spacer').id, p: { ...blocks[i].p } }; const n = [...blocks]; n.splice(i + 1, 0, c); change(n); setSel(c.id); };
  const del = (i: number) => { const n = blocks.filter((_, k) => k !== i); change(n); setSel(n[Math.min(i, n.length - 1)]?.id ?? null); };

  const save = () => start(async () => {
    const r = await saveDesign(brandId, target, id, { blocks }, subject);
    if (r.ok) { setDirty(false); setMsg('Saved'); } else setMsg(r.error ?? 'Could not save');
  });

  const onDrop = (e: React.DragEvent, at: number) => {
    e.preventDefault();
    const t = e.dataTransfer.getData('text/plain');
    if (t.startsWith('new:')) insert(t.slice(4) as BlockType, at);
    else if (dragFrom.current !== null) move(dragFrom.current, at > dragFrom.current ? at - 1 : at);
    dragFrom.current = null;
  };

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2" style={{ marginBottom: 12 }}>
        <a href={backHref} className="muted">← Back</a>
        <input value={subject} onChange={(e) => { setSubject(e.target.value); setDirty(true); }} placeholder={target === 'page' ? 'Page title' : 'Subject line'} style={{ flex: 1, minWidth: 220 }} />
        <span className="muted small">{saving ? 'Saving…' : msg || (dirty ? 'Unsaved changes' : '')}</span>
        <button onClick={save} disabled={saving}>Save</button>
      </div>

      <div className="grid gap-3" style={{ gridTemplateColumns: 'minmax(220px,260px) minmax(0,1fr) minmax(240px,300px)' }}>
        <div className="stack">
          <div className="card">
            <strong className="small">Add a block</strong>
            <div className="grid grid-cols-2 gap-1.5" style={{ marginTop: 8 }}>
              {ORDER.map((t) => (
                <button key={t} type="button" className="ghost" draggable onDragStart={(e) => e.dataTransfer.setData('text/plain', `new:${t}`)}
                  onClick={() => insert(t, current ? blocks.findIndex((b) => b.id === current.id) + 1 : blocks.length)} style={{ fontSize: 13, padding: '6px 8px' }}>{BLOCKS[t].label}</button>
              ))}
            </div>
            <p className="muted small" style={{ margin: '8px 0 0' }}>Click to add below the selected block, or drag into the list.</p>
          </div>
          <div className="card" onDragOver={(e) => e.preventDefault()} onDrop={(e) => onDrop(e, blocks.length)}>
            <strong className="small">Layout</strong>
            {blocks.map((b, i) => (
              <div key={b.id} draggable onDragStart={(e) => { dragFrom.current = i; e.dataTransfer.setData('text/plain', `move:${i}`); }}
                onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.stopPropagation(); onDrop(e, i); }}
                onClick={() => setSel(b.id)} data-testid="block-row"
                style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '6px 8px', marginTop: 6, borderRadius: 6, cursor: 'grab', border: `1px solid ${sel === b.id ? 'var(--brand, #5b5bd6)' : 'var(--line, #e5e5e5)'}` }}>
                <span style={{ flex: 1, fontSize: 13 }}>{BLOCKS[b.type].label}{b.show_tag ? ` · ${b.show_tag}` : ''}</span>
                <button type="button" className="ghost" title="Move up" onClick={(e) => { e.stopPropagation(); move(i, i - 1); }} style={{ padding: '0 6px' }}>↑</button>
                <button type="button" className="ghost" title="Move down" onClick={(e) => { e.stopPropagation(); move(i, i + 1); }} style={{ padding: '0 6px' }}>↓</button>
                <button type="button" className="ghost" title="Duplicate" onClick={(e) => { e.stopPropagation(); dup(i); }} style={{ padding: '0 6px' }}>⧉</button>
                <button type="button" className="ghost" title="Delete" onClick={(e) => { e.stopPropagation(); del(i); }} style={{ padding: '0 6px' }}>✕</button>
              </div>
            ))}
            {!blocks.length && <p className="muted small">Empty. Add a block.</p>}
          </div>
        </div>

        <div>
          <div className="flex gap-2" style={{ marginBottom: 8 }}>
            <button type="button" className={mobile ? 'ghost' : ''} onClick={() => setMobile(false)}>Desktop</button>
            <button type="button" className={mobile ? '' : 'ghost'} onClick={() => setMobile(true)}>Mobile</button>
          </div>
          <iframe title="Email preview" sandbox="" srcDoc={html} style={{ width: mobile ? 375 : '100%', maxWidth: '100%', height: 760, border: '1px solid var(--line, #ddd)', borderRadius: 8, background: '#fff', display: 'block', margin: '0 auto' }} />
        </div>

        <div className="card" style={{ alignSelf: 'start' }}>
          {current ? (<div className="stack">
            <strong style={{ display: "block" }}>{BLOCKS[current.type].label} settings</strong>
            {BLOCKS[current.type].fields.map((f) => (
              <FieldInput key={f.key} f={f} value={current.p[f.key] ?? BLOCKS[current.type].defaults[f.key] ?? ''} onChange={(v) => patch(current.id, f.key, v)} pick={() => setPicker(() => (url: string) => patch(current.id, f.key, url))} />
            ))}
            <label className="muted small">Show only to contacts with tag (optional)
              <input value={current.show_tag ?? ''} onChange={(e) => setTag(current.id, e.target.value)} placeholder="e.g. vip   (use !vip to hide from vips)" />
            </label>
          </div>) : <p className="muted">Select a block to edit it.</p>}
        </div>
      </div>

      {picker && <ImagePicker brandId={brandId} media={media} onUploaded={(m) => setMedia([m, ...media])} onClose={() => setPicker(null)} onPick={(u) => { picker(u); setPicker(null); }} />}
    </div>
  );
}

function FieldInput({ f, value, onChange, pick }: { f: Field; value: string; onChange: (v: string) => void; pick: () => void }) {
  return (
    <label className="muted small">{f.label}
      {f.kind === 'textarea' ? <textarea rows={5} value={value} onChange={(e) => onChange(e.target.value)} />
        : f.kind === 'select' ? <select value={value} onChange={(e) => onChange(e.target.value)}>{f.options!.map((o) => <option key={o}>{o}</option>)}</select>
        : f.kind === 'image' ? (<span style={{ display: 'flex', gap: 6 }}><input value={value} onChange={(e) => onChange(e.target.value)} placeholder="https://…" /><button type="button" className="ghost" onClick={pick}>Library</button></span>)
        : f.kind === 'color' ? <input value={value} onChange={(e) => onChange(e.target.value)} placeholder="#5b5bd6" />
        : <input type={f.kind === 'number' ? 'number' : 'text'} value={value} onChange={(e) => onChange(e.target.value)} />}
      {f.hint && <span className="small" style={{ display: 'block', opacity: 0.7 }}>{f.hint}</span>}
    </label>
  );
}

function ImagePicker({ brandId, media, onUploaded, onPick, onClose }: { brandId: string; media: Media[]; onUploaded: (m: Media) => void; onPick: (url: string) => void; onClose: () => void }) {
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const upload = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true); setErr('');
    const fd = new FormData(); fd.set('file', file);
    const r = await uploadMedia(brandId, fd);
    setBusy(false);
    if (r.ok && r.media) { onUploaded(r.media); onPick(r.media.url); } else setErr(r.error ?? 'Upload failed');
  };
  return (
    <div role="dialog" aria-label="Image library" onClick={onClose} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.45)', display: 'grid', placeItems: 'center', zIndex: 60 }}>
      <div className="card" onClick={(e) => e.stopPropagation()} style={{ width: 'min(720px, 92vw)', maxHeight: '80vh', overflow: 'auto', background: 'var(--bg-elev, #fff)' }}>
        <div className="row"><strong>Image library</strong><button type="button" className="ghost" onClick={onClose}>Close</button></div>
        <label className="muted small" style={{ display: 'block', margin: '8px 0' }}>{busy ? 'Uploading…' : 'Upload a new image (PNG, JPG, GIF, WebP, max 5 MB)'}
          <input type="file" accept="image/png,image/jpeg,image/gif,image/webp" onChange={(e) => upload(e.target.files?.[0])} />
        </label>
        {err && <p className="err">{err}</p>}
        <div className="grid gap-2" style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(120px,1fr))' }}>
          {media.map((m) => (
            <button key={m.id} type="button" className="ghost" onClick={() => onPick(m.url)} style={{ padding: 4, display: 'block' }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={m.url} alt={m.name} style={{ width: '100%', height: 90, objectFit: 'cover', borderRadius: 4 }} />
              <span className="small" style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{m.name}</span>
            </button>
          ))}
        </div>
        {!media.length && <p className="muted">No images yet. Upload one above.</p>}
      </div>
    </div>
  );
}
