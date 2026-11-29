import { notFound } from 'next/navigation';
import { Filter } from 'lucide-react';
import { sessionClient } from '@/lib/supabase';
import { createSegment, deleteSegment } from '@/app/actions';
import { resolveSegment, RULE_LABELS, type Rule, type RuleType } from '@/lib/segments';
import { SubmitButton } from '@/components/submit-button';

export default async function Segments(
  props: { params: Promise<{ slug: string }>; searchParams: Promise<{ saved?: string; error?: string }> }
) {
  const searchParams = await props.searchParams;
  const params = await props.params;
  const db = sessionClient();
  const { data: brand } = await db.from('brands').select('id').eq('slug', params.slug).maybeSingle();
  if (!brand) notFound();
  const { data: segs } = await db.from('segments').select('id, name, match, rules').eq('brand_id', brand.id).order('name');
  const counts = await Promise.all((segs ?? []).map((s) => resolveSegment(db, brand.id, s.match, s.rules as Rule[]).then((ids) => ids.length)));
  const types = Object.entries(RULE_LABELS) as [RuleType, { label: string; hint: string }][];

  return (
    <div className="space-y-5">
      <div><h1>Segments</h1><p className="mt-0.5 text-[13px] text-ink-2">Saved groups of subscribers, rebuilt every time you use them. Send a campaign to a segment from the Campaigns page.</p></div>
      {searchParams.saved && <p className="ok">Segment saved.</p>}
      {searchParams.error && <p className="err">Give the segment a name and at least one rule.</p>}

      <div className="grid gap-4 md:grid-cols-2">
        {(segs ?? []).map((s, i) => (
          <div key={s.id} className="v-card p-5">
            <div className="flex items-start justify-between gap-3">
              <div><div className="flex items-center gap-2"><Filter size={15} className="text-brand" /><strong className="text-[15px]">{s.name}</strong></div>
                <div className="tnum mt-1 text-[24px] font-semibold">{counts[i]} <span className="text-[12px] font-normal text-ink-2">subscribers</span></div></div>
              <form action={deleteSegment.bind(null, brand.id, params.slug, s.id)}><button className="ghost">Delete</button></form>
            </div>
            <p className="mt-3 text-[12px] font-medium text-ink-3">Matches {s.match === 'all' ? 'ALL' : 'ANY'} of:</p>
            <ul className="mt-1 space-y-1 text-[13px] text-ink-2">{(s.rules as Rule[]).map((r, j) => <li key={j}>• {RULE_LABELS[r.type]?.label ?? r.type}: <strong className="text-ink-1">{r.value}</strong></li>)}</ul>
          </div>
        ))}
        {!segs?.length && <p className="muted">No segments yet. Create your first below.</p>}
      </div>

      <h2>New segment</h2>
      <form action={createSegment.bind(null, brand.id, params.slug)} className="card stack">
        <input name="name" placeholder="Segment name (e.g. Engaged last 30 days)" required />
        <select name="match"><option value="all">Contact must match ALL rules</option><option value="any">Contact can match ANY rule</option></select>
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="grid gap-2 sm:grid-cols-2">
            <select name={`type${i}`} defaultValue={i === 1 ? 'tag' : ''}>{i > 1 && <option value="">(no rule)</option>}{types.map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select>
            <input name={`value${i}`} placeholder={i === 1 ? 'Value (tag name, list name, days…)' : 'Value (optional)'} />
          </div>
        ))}
        <SubmitButton>Save segment</SubmitButton>
      </form>
    </div>
  );
}
