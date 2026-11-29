import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ARTICLES } from '@/lib/help';

export default async function HelpArticle(props: { params: Promise<{ slug: string }> }) {
  const params = await props.params;
  const a = ARTICLES.find((x) => x.slug === params.slug);
  if (!a) notFound();
  const bullets = a.body.filter((p) => p.startsWith('• '));
  return (
    <main className="mx-auto max-w-2xl p-6">
      <Link href="/help" className="muted">← Help centre</Link>
      <h1>{a.title}</h1>
      {a.body.filter((p) => !p.startsWith('• ')).map((p, i) => <p key={i}>{p}</p>)}
      {bullets.length > 0 && <ul style={{ paddingLeft: 20, listStyle: 'disc' }}>{bullets.map((b, i) => <li key={i}>{b.slice(2)}</li>)}</ul>}
    </main>
  );
}
