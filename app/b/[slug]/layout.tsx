import { notFound } from 'next/navigation';
import { sessionClient } from '@/lib/supabase';
import { signOut } from '@/app/actions';
import { Shell } from '@/components/shell';

export default async function BrandLayout({ children, params }: { children: React.ReactNode; params: { slug: string } }) {
  const db = sessionClient();
  const [{ data: brand }, { data: u }] = await Promise.all([
    db.from('brands').select('name, slug, from_email').eq('slug', params.slug).maybeSingle(),
    db.auth.getUser(),
  ]);
  if (!brand) notFound();
  return <Shell brand={brand} email={u.user?.email ?? ''} signOut={signOut}>{children}</Shell>;
}
