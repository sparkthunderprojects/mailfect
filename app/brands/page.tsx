import Link from 'next/link';
import { sessionClient } from '@/lib/supabase';
import { createBrand, signOut } from '@/app/actions';

export default async function Home() {
  const { data: brands } = await sessionClient().from('brands').select('id, name, slug, from_email').order('name');
  return (
    <main className="page themed min-h-screen px-4 py-10 lg:px-6">
      <div className="row">
        <div><h1>Sparkcampaign</h1><p className="muted">One platform, every brand you run.</p></div>
        <form action={signOut}><button className="ghost">Sign out</button></form>
      </div>

      <h2>Brands</h2>
      {(brands ?? []).map((b) => (
        <Link key={b.id} href={`/b/${b.slug}`}>
          <div className="card row"><strong>{b.name}</strong><span className="muted">{b.from_email}</span></div>
        </Link>
      ))}
      {!brands?.length && <p className="muted">No brands yet. Create your first one below.</p>}

      <h2>New brand</h2>
      <form action={createBrand} className="card stack">
        <input name="name" placeholder="Brand name (e.g. Knightverge)" required />
        <input name="slug" placeholder="URL slug (e.g. knightverge)" required />
        <input name="from_name" placeholder="From name (e.g. Knightverge)" />
        <input name="from_email" type="email" placeholder="From address (e.g. hello@knightverge.com)" required />
        <input name="physical_address" placeholder="Postal address (required to send marketing email)" />
        <button>Create brand</button>
      </form>
    </main>
  );
}
