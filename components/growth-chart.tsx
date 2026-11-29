'use client';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

export type GrowthRow = { day: string; added: number; lost: number; total: number };
const axis = { tickLine: false, axisLine: false, tick: { fill: 'var(--text-3)', fontSize: 11 } } as const;
const tip = { contentStyle: { background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 10, fontSize: 12 } };

export function GrowthChart({ data }: { data: GrowthRow[] }) {
  const rows = data.map((d) => ({ ...d, label: new Date(d.day + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }) }));
  return (
    <div className="stack">
      <div className="card"><strong className="small">Subscribers over time</strong>
        <div style={{ height: 220 }}><ResponsiveContainer width="100%" height="100%"><AreaChart data={rows} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" /><XAxis dataKey="label" {...axis} interval="preserveStartEnd" minTickGap={24} /><YAxis {...axis} allowDecimals={false} /><Tooltip {...tip} />
          <Area type="monotone" dataKey="total" name="Subscribers" stroke="var(--accent)" strokeWidth={2} fill="var(--accent)" fillOpacity={0.15} /></AreaChart></ResponsiveContainer></div></div>
      <div className="card"><strong className="small">New vs unsubscribed per day</strong>
        <div style={{ height: 200 }}><ResponsiveContainer width="100%" height="100%"><BarChart data={rows} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" /><XAxis dataKey="label" {...axis} interval="preserveStartEnd" minTickGap={24} /><YAxis {...axis} allowDecimals={false} /><Tooltip {...tip} />
          <Bar dataKey="added" name="New" fill="var(--success)" radius={[3, 3, 0, 0]} /><Bar dataKey="lost" name="Unsubscribed" fill="var(--danger, #dc2626)" radius={[3, 3, 0, 0]} /></BarChart></ResponsiveContainer></div></div>
    </div>
  );
}
