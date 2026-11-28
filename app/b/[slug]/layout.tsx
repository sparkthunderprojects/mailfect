import Link from 'next/link';
import { notFound } from 'next/navigation';
import { sessionClient } from '@/lib/supabase';
import { signOut } from '@/app/actions';
import { Nav } from './nav';

export default async function BrandLayout({ children, params }: { children: React.ReactNode; params: { slug: string } }) {
  const db = sessionClient();
  const { data: brand } = await db.from('brands').select('name, slug, from_email').eq('slug', params.slug).maybeSingle();
  if (!brand) notFound();
  return (
    <div className="shell">
      <aside className="side">
        <Link href="/" className="muted small">← All brands</Link>
        <div className="brandname">{brand.name}</div>
        <div className="muted small">{brand.from_email}</div>
        <Nav slug={brand.slug} />
        <form action={signOut} style={{ marginTop: 'auto' }}><button className="ghost" style={{ width: '100%' }}>Sign out</button></form>
      </aside>
      <section className="content">{children}</section>
    </div>
  );
}
