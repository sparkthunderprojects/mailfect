'use client';
import { motion } from 'framer-motion';
import { Sparkline } from './sparkline';

export function KpiTile({ label, value, sub, spark, tone = 'accent', index = 0 }: {
  label: string; value: string; sub?: string; spark?: number[]; tone?: 'accent' | 'success' | 'danger' | 'warning'; index?: number;
}) {
  return (
    <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} whileHover={{ y: -2 }}
      transition={{ delay: index * 0.06, duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
      className="v-card relative overflow-hidden p-5 transition-[border-color] hover:border-line-strong">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="v-label truncate">{label}</div>
          <div className="tnum mt-1.5 text-[28px] font-semibold leading-9 tracking-[-0.02em] text-ink-1">{value}</div>
          {sub && <div className="mt-1 text-[12px] text-ink-2">{sub}</div>}
        </div>
        {spark && <div className="shrink-0 pt-1"><Sparkline data={spark} color={`var(--${tone === 'accent' ? 'accent' : tone})`} /></div>}
      </div>
    </motion.div>
  );
}
