// Pure-CSS product visuals (no stock photos) used on the marketing pages.
const bars = [38, 52, 44, 68, 58, 82, 74, 92, 70, 96];

export function DashboardMock() {
  return (
    <div className="relative mx-auto w-full max-w-[980px]">
      <div className="absolute -inset-x-10 -top-10 bottom-0 rounded-[40px] bg-gradient-to-b from-indigo-500/30 via-violet-500/10 to-transparent blur-3xl" />
      <div className="relative overflow-hidden rounded-xl border border-white/15 bg-[#10131C] shadow-[0_40px_120px_-20px_rgba(99,102,241,0.55)]">
        <div className="flex items-center gap-1.5 border-b border-white/10 px-4 py-3">
          <i className="h-2.5 w-2.5 rounded-full bg-white/20" /><i className="h-2.5 w-2.5 rounded-full bg-white/20" /><i className="h-2.5 w-2.5 rounded-full bg-white/20" />
          <span className="ml-3 rounded-md bg-white/5 px-3 py-1 text-[11px] text-white/40">app / dashboard</span>
        </div>
        <div className="grid grid-cols-[150px_1fr] text-left">
          <div className="hidden border-r border-white/10 p-3 sm:block">
            {['Dashboard', 'Analytics', 'Contacts', 'Campaigns', 'Templates', 'Automations'].map((l, i) => (
              <div key={l} className={`mb-1 rounded-md px-3 py-2 text-[12px] ${i === 0 ? 'bg-indigo-400/15 text-indigo-300' : 'text-white/50'}`}>{l}</div>
            ))}
          </div>
          <div className="col-span-2 p-5 sm:col-span-1">
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              {[['Subscribers', '12,480'], ['Emails sent', '48,210'], ['Open rate', '46.2%'], ['Click rate', '9.8%']].map(([l, v]) => (
                <div key={l} className="rounded-lg border border-white/10 bg-white/[0.03] p-3">
                  <div className="text-[10px] uppercase tracking-wider text-white/40">{l}</div>
                  <div className="mt-1 text-[20px] font-semibold text-white">{v}</div>
                </div>
              ))}
            </div>
            <div className="mt-3 rounded-lg border border-white/10 bg-white/[0.03] p-4">
              <div className="mb-3 text-[12px] font-medium text-white/70">Engagement</div>
              <div className="flex h-[150px] items-end gap-2">
                {bars.map((h, i) => (
                  <div key={i} className="flex flex-1 items-end gap-1">
                    <div className="w-full rounded-t bg-indigo-400" style={{ height: `${h}%` }} />
                    <div className="w-full rounded-t bg-emerald-400/80" style={{ height: `${h * 0.5}%` }} />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function EmailMock() {
  return (
    <div className="mx-auto w-[220px] rounded-lg bg-white p-3 shadow-card ring-1 ring-black/5">
      <div className="h-2 w-16 rounded bg-slate-300" />
      <div className="mt-3 h-[84px] rounded-md bg-gradient-to-br from-indigo-500 to-fuchsia-500" />
      <div className="mt-3 h-2.5 w-4/5 rounded bg-slate-800" />
      <div className="mt-2 h-2 w-full rounded bg-slate-200" /><div className="mt-1.5 h-2 w-11/12 rounded bg-slate-200" />
      <div className="mt-3 inline-block rounded-md bg-indigo-600 px-3 py-1.5 text-[10px] font-semibold text-white">Read more</div>
    </div>
  );
}

export function FlowMock() {
  const node = (t: string, s: string, c: string) => (
    <div className="rounded-lg border border-line bg-surface px-3 py-2 shadow-card"><div className={`text-[10px] font-semibold uppercase tracking-wider ${c}`}>{t}</div><div className="text-[12px] text-ink-1">{s}</div></div>
  );
  return (
    <div className="mx-auto flex w-[230px] flex-col items-center gap-1.5">
      {node('Trigger', 'Someone signs up', 'text-brand')}
      <i className="h-4 w-px bg-line-strong" />
      {node('Action', 'Send welcome email', 'text-success')}
      <i className="h-4 w-px bg-line-strong" />
      {node('Result', 'Tracked and reported', 'text-warning')}
    </div>
  );
}

export function StatsMock() {
  return (
    <div className="mx-auto w-[230px] rounded-lg border border-line bg-surface p-3 shadow-card">
      <div className="flex items-end gap-1.5 h-[78px]">{bars.map((h, i) => <div key={i} className="flex-1 rounded-t bg-brand" style={{ height: `${h}%`, opacity: 0.35 + h / 160 }} />)}</div>
      <div className="mt-3 grid grid-cols-3 gap-2 text-center">
        {[['98%', 'Delivered'], ['46%', 'Opened'], ['10%', 'Clicked']].map(([v, l]) => <div key={l}><div className="text-[14px] font-semibold text-ink-1">{v}</div><div className="text-[9px] uppercase tracking-wider text-ink-3">{l}</div></div>)}
      </div>
    </div>
  );
}

export function ContactsMock() {
  return (
    <div className="mx-auto w-[230px] rounded-lg border border-line bg-surface p-2 shadow-card">
      {[['Ada L.', 'subscribed'], ['Grace H.', 'subscribed'], ['Alan T.', 'unsubscribed']].map(([n, s]) => (
        <div key={n} className="flex items-center justify-between border-b border-line px-2 py-2 last:border-0">
          <span className="flex items-center gap-2 text-[12px] text-ink-1"><i className="grid h-6 w-6 place-items-center rounded-full bg-brand-soft text-[10px] font-semibold not-italic text-brand">{n[0]}</i>{n}</span>
          <span className="pill !text-[10px]">{s}</span>
        </div>
      ))}
    </div>
  );
}
