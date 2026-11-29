'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Filter, BarChart3, ChevronRight, ChevronsLeft, ChevronsRight, FileText, LayoutDashboard, LogOut, Menu, Send, Settings, Users, Workflow, X, ArrowLeftRight, ImageIcon, GitBranch, ClipboardList, Globe, ListChecks, LineChart, Plug, ShieldCheck, MessageSquare, Share2 } from 'lucide-react';
import { ThemeToggle } from './theme-toggle';
import { cn } from '@/lib/utils';

const ITEMS = [
  { href: '', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/analytics', label: 'Analytics', icon: BarChart3 },
  { href: '/reports', label: 'Reports', icon: LineChart },
  { href: '/contacts', label: 'Contacts', icon: Users },
  { href: '/segments', label: 'Segments', icon: Filter },
  { href: '/campaigns', label: 'Campaigns', icon: Send },
  { href: '/templates', label: 'Templates', icon: FileText },
  { href: '/automations', label: 'Automations', icon: Workflow },
  { href: '/journeys', label: 'Journeys', icon: GitBranch },
  { href: '/forms', label: 'Forms', icon: ClipboardList },
  { href: '/pages', label: 'Pages', icon: Globe },
  { href: '/surveys', label: 'Surveys', icon: ListChecks },
  { href: '/deliverability', label: 'Deliverability', icon: ShieldCheck },
  { href: '/sms', label: 'Text messages', icon: MessageSquare },
  { href: '/social', label: 'Social & ads', icon: Share2 },
  { href: '/integrations', label: 'Integrations', icon: Plug },
  { href: '/media', label: 'Media', icon: ImageIcon },
  { href: '/settings', label: 'Settings', icon: Settings },
];

function Sidebar({ brand, collapsed, onNavigate }: { brand: { name: string; slug: string; from_email: string }; collapsed: boolean; onNavigate?: () => void }) {
  const path = usePathname();
  return (
    <div className="flex h-full flex-col gap-1 p-3">
      <Link href="/brands" onClick={onNavigate} className={cn('mb-2 flex items-center gap-2.5 px-2 py-2 !text-ink-1', collapsed && 'justify-center px-0')}>
        <span className="v-brand-gradient grid h-8 w-8 shrink-0 place-items-center rounded-md text-[14px] font-bold text-white">M</span>
        {!collapsed && <span className="text-[16px] font-semibold tracking-[-0.02em]">Sparkcampaign</span>}
      </Link>
      {!collapsed && (
        <Link href="/brands" onClick={onNavigate} className="v-card mb-3 flex items-center gap-2.5 p-2.5 !text-ink-1 hover:!border-line-strong">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-md bg-brand-soft text-[13px] font-semibold text-brand">{brand.name.slice(0, 1).toUpperCase()}</span>
          <span className="min-w-0 flex-1"><span className="block truncate text-[13px] font-medium">{brand.name}</span><span className="block truncate text-[11px] text-ink-3">{brand.from_email}</span></span>
          <ArrowLeftRight size={14} className="text-ink-3" />
        </Link>
      )}
      <nav className="flex flex-col gap-0.5">
        {ITEMS.map(({ href, label, icon: Icon }) => {
          const to = `/b/${brand.slug}${href}`;
          const active = href === '' ? path === to : path.startsWith(to);
          return (
            <Link key={label} href={to} onClick={onNavigate} title={collapsed ? label : undefined}
              className={cn('relative flex h-9 items-center gap-3 rounded-md px-3 text-[13px] font-medium !text-ink-2 transition-colors hover:bg-surface-2 hover:!text-ink-1', collapsed && 'justify-center px-0', active && '!text-brand')}>
              {active && <motion.span layoutId="nav-active" className="absolute inset-0 rounded-md bg-brand-soft" transition={{ type: 'spring', stiffness: 400, damping: 32 }} />}
              <Icon size={17} className="relative" />
              {!collapsed && <span className="relative">{label}</span>}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

export function Shell({ brand, email, signOut, children }: { brand: { name: string; slug: string; from_email: string }; email: string; signOut: () => Promise<void>; children: React.ReactNode }) {
  const path = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [menu, setMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  useEffect(() => { try { setCollapsed(localStorage.getItem('mailfect-collapsed') === '1'); } catch {} }, []);
  useEffect(() => { setDrawer(false); }, [path]);
  useEffect(() => {
    const close = (e: MouseEvent) => { if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenu(false); };
    document.addEventListener('mousedown', close); return () => document.removeEventListener('mousedown', close);
  }, []);
  const toggle = () => setCollapsed((c) => { try { localStorage.setItem('mailfect-collapsed', c ? '0' : '1'); } catch {} return !c; });
  const section = ITEMS.find((i) => (i.href === '' ? path === `/b/${brand.slug}` : path.startsWith(`/b/${brand.slug}${i.href}`)))?.label ?? 'Dashboard';
  const initials = (email || '?').slice(0, 2).toUpperCase();

  return (
    <div className="themed min-h-screen">
      <aside className={cn('fixed inset-y-0 left-0 z-40 hidden border-r border-line bg-surface transition-[width] duration-200 md:block', collapsed ? 'w-[68px]' : 'w-[264px]')}>
        <Sidebar brand={brand} collapsed={collapsed} />
        <button type="button" onClick={toggle} aria-label="Collapse sidebar" className="!absolute bottom-4 left-1/2 !h-8 !w-8 -translate-x-1/2 !rounded-md !border !border-line !bg-surface !p-0 !text-ink-3 hover:!bg-surface-2 hover:!text-ink-1">
          {collapsed ? <ChevronsRight size={15} /> : <ChevronsLeft size={15} />}
        </button>
      </aside>

      <AnimatePresence>
        {drawer && (
          <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-40 bg-black/50 md:hidden" onClick={() => setDrawer(false)} />
            <motion.aside initial={{ x: -280 }} animate={{ x: 0 }} exit={{ x: -280 }} transition={{ type: 'spring', stiffness: 380, damping: 36 }} className="fixed inset-y-0 left-0 z-50 w-[264px] border-r border-line bg-surface md:hidden">
              <button type="button" onClick={() => setDrawer(false)} aria-label="Close" className="!absolute right-3 top-4 !h-8 !w-8 !bg-transparent !p-0 !text-ink-2"><X size={16} /></button>
              <Sidebar brand={brand} collapsed={false} onNavigate={() => setDrawer(false)} />
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      <div className={cn('transition-[padding] duration-200', collapsed ? 'md:pl-[68px]' : 'md:pl-[264px]')}>
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-line bg-canvas px-4 lg:px-6" style={{ backdropFilter: 'blur(12px)' }}>
          <button type="button" onClick={() => setDrawer(true)} aria-label="Menu" className="!h-9 !w-9 !border !border-line !bg-surface !p-0 !text-ink-2 md:!hidden"><Menu size={16} /></button>
          <nav className="flex items-center gap-1.5 text-[13px] text-ink-2" aria-label="Breadcrumb">
            <span className="hidden sm:inline">{brand.name}</span>
            <ChevronRight size={13} className="hidden text-ink-3 sm:inline" />
            <span className="font-medium text-ink-1">{section}</span>
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <ThemeToggle />
            <div ref={menuRef} className="relative">
              <button type="button" onClick={() => setMenu((m) => !m)} aria-label="Account" className="!h-9 !w-9 !rounded-full !bg-transparent !p-0">
                <span className="v-brand-gradient grid h-9 w-9 place-items-center rounded-full text-[11px] font-semibold text-white ring-2 ring-brand-soft">{initials}</span>
              </button>
              <AnimatePresence>
                {menu && (
                  <motion.div initial={{ opacity: 0, y: -6, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.12 }}
                    className="absolute right-0 top-11 w-60 rounded-lg border border-line bg-surface p-1.5 shadow-pop">
                    <div className="px-2.5 py-2"><div className="text-[11px] text-ink-3">Signed in as</div><div className="truncate text-[13px] font-medium text-ink-1">{email}</div></div>
                    <div className="my-1 h-px bg-line" />
                    <Link href={`/b/${brand.slug}/settings`} className="flex items-center gap-2 rounded-sm px-2.5 py-2 text-[13px] !text-ink-1 hover:bg-surface-2"><Settings size={15} /> Brand settings</Link>
                    <Link href={`/b/${brand.slug}/services`} className="flex items-center gap-2 rounded-sm px-2.5 py-2 text-[13px] !text-ink-1 hover:bg-surface-2"><Settings size={15} /> Connect services</Link>
                    <Link href={`/b/${brand.slug}/team`} className="flex items-center gap-2 rounded-sm px-2.5 py-2 text-[13px] !text-ink-1 hover:bg-surface-2"><Users size={15} /> Team</Link>
                    <Link href={`/b/${brand.slug}/billing`} className="flex items-center gap-2 rounded-sm px-2.5 py-2 text-[13px] !text-ink-1 hover:bg-surface-2"><FileText size={15} /> Billing & plan</Link>
                    <Link href={`/b/${brand.slug}/audit`} className="flex items-center gap-2 rounded-sm px-2.5 py-2 text-[13px] !text-ink-1 hover:bg-surface-2"><ListChecks size={15} /> Audit log</Link>
                    <Link href="/account" className="flex items-center gap-2 rounded-sm px-2.5 py-2 text-[13px] !text-ink-1 hover:bg-surface-2"><Settings size={15} /> Account & security</Link>
                    <Link href="/help" className="flex items-center gap-2 rounded-sm px-2.5 py-2 text-[13px] !text-ink-1 hover:bg-surface-2"><ClipboardList size={15} /> Help centre</Link>
                    <Link href="/brands" className="flex items-center gap-2 rounded-sm px-2.5 py-2 text-[13px] !text-ink-1 hover:bg-surface-2"><ArrowLeftRight size={15} /> Switch brand</Link>
                    <form action={signOut}><button className="!flex !h-auto w-full !justify-start !gap-2 !rounded-sm !bg-transparent !px-2.5 !py-2 !text-[13px] !font-normal !text-ink-1 hover:!bg-surface-2"><LogOut size={15} /> Sign out</button></form>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </header>
        <motion.main key={path} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }} className="mx-auto max-w-[1280px] p-4 lg:p-6">
          {children}
        </motion.main>
      </div>
    </div>
  );
}
