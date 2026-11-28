'use client';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

export type DayRow = { day: string; sent: number; delivered: number; opened: number; clicked: number };

export function EngagementChart({ data, height = 300 }: { data: DayRow[]; height?: number }) {
  const rows = data.map((d) => ({ ...d, label: new Date(d.day + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }) }));
  const series = [['sent', 'Sent', 'var(--accent)'], ['opened', 'Opened', 'var(--success)'], ['clicked', 'Clicked', 'var(--warning)']] as const;
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={rows} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
          <defs>{series.map(([k, , c]) => (
            <linearGradient key={k} id={`g-${k}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={c} stopOpacity={0.28} /><stop offset="100%" stopColor={c} stopOpacity={0} /></linearGradient>
          ))}</defs>
          <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
          <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: 'var(--text-3)', fontSize: 11 }} interval="preserveStartEnd" minTickGap={24} />
          <YAxis tickLine={false} axisLine={false} allowDecimals={false} tick={{ fill: 'var(--text-3)', fontSize: 11 }} />
          <Tooltip cursor={{ stroke: 'var(--border-strong)' }} contentStyle={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 10, fontSize: 12, boxShadow: 'var(--shadow-pop)' }} labelStyle={{ color: 'var(--text-2)' }} />
          {series.map(([k, name, c]) => (
            <Area key={k} type="monotone" dataKey={k} name={name} stroke={c} strokeWidth={2} fill={`url(#g-${k})`} />
          ))}
        </AreaChart>
      </ResponsiveContainer>
      <div className="mt-2 flex gap-4 pl-4 text-[12px] text-ink-2">
        {series.map(([k, name, c]) => <span key={k} className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full" style={{ background: c }} />{name}</span>)}
      </div>
    </div>
  );
}
