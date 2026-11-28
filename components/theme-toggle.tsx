'use client';
import { useEffect, useState } from 'react';
import { useTheme } from 'next-themes';
import { AnimatePresence, motion } from 'framer-motion';
import { Moon, Sun } from 'lucide-react';

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const dark = mounted && resolvedTheme === 'dark';
  return (
    <button type="button" aria-label="Toggle theme" onClick={() => setTheme(dark ? 'light' : 'dark')}
      className="!h-9 !w-9 !rounded-md !border !border-line !bg-surface !p-0 !text-ink-2 hover:!bg-surface-2 hover:!text-ink-1">
      <AnimatePresence mode="wait" initial={false}>
        <motion.span key={dark ? 'm' : 's'} initial={{ rotate: dark ? 90 : -90, scale: 0, opacity: 0 }} animate={{ rotate: 0, scale: 1, opacity: 1 }}
          exit={{ rotate: dark ? -90 : 90, scale: 0, opacity: 0 }} transition={{ type: 'spring', stiffness: 300, damping: 25 }} className="grid place-items-center">
          {dark ? <Moon size={16} /> : <Sun size={16} />}
        </motion.span>
      </AnimatePresence>
    </button>
  );
}
