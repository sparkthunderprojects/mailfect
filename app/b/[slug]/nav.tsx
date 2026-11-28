'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const items = [
  ['', 'Dashboard'], ['/contacts', 'Contacts'], ['/campaigns', 'Campaigns'],
  ['/templates', 'Templates'], ['/automations', 'Automations'], ['/settings', 'Settings'],
] as const;

export function Nav({ slug }: { slug: string }) {
  const path = usePathname();
  return (
    <nav className="nav">
      {items.map(([href, label]) => {
        const to = `/b/${slug}${href}`;
        const active = href === '' ? path === to : path.startsWith(to);
        return <Link key={href} href={to} className={active ? 'active' : ''}>{label}</Link>;
      })}
    </nav>
  );
}
