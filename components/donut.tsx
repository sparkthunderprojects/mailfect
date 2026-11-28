'use client';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
export function Donut({ data }: { data: { name: string; value: number; color: string }[] }) {
  const total = data.reduce((a, b) => a + b.value, 0);
  return (
    <div className="flex items-center gap-5">
      <div className="relative h-[150px] w-[150px] shrink-0">
        <ResponsiveContainer>
          <PieChart>
            <Pie data={total ? data : [{ name: 'None', value: 1, color: 'var(--surface-3)' }]} dataKey="value" innerRadius={50} outerRadius={70} stroke="none" paddingAngle={total ? 2 : 0}>
              {(total ? data : [{ color: 'var(--surface-3)' }]).map((d, i) => <Cell key={i} fill={d.color} />)}
            </Pie>
            {total > 0 && <Tooltip contentStyle={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 10, fontSize: 12 }} />}
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
          <div><div className="tnum text-[20px] font-semibold text-ink-1">{total}</div><div className="v-label">emails</div></div>
        </div>
      </div>
      <ul className="min-w-0 flex-1 space-y-2 text-[13px]">
        {data.map((d) => (
          <li key={d.name} className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-2 text-ink-2"><i className="h-2 w-2 rounded-full" style={{ background: d.color }} />{d.name}</span>
            <span className="tnum font-medium text-ink-1">{d.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
