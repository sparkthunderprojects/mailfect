import Link from 'next/link';
import { ARTICLES } from '@/lib/help';

export const metadata = { title: 'Help centre · Sparkcampaign' };
export default function Help() {
  return (
    <main className="mx-auto max-w-2xl p-6">
      <h1>Help centre</h1>
      <p className="muted">Short guides for everything in Sparkcampaign.</p>
      <div className="stack">{ARTICLES.map((a) => <Link key={a.slug} href={`/help/${a.slug}`} className="card"><strong>{a.title}</strong><br /><span className="muted small">{a.summary}</span></Link>)}</div>
    </main>
  );
}
