import { Code2 } from 'lucide-react';
import { sessionClient } from '@/lib/supabase';
import { SITE } from '@/lib/site';
import { SiteFooter, SiteHeader } from '@/components/site/header';
import { Reveal } from '@/components/site/reveal';

export const metadata = { title: `Developers — ${SITE.name}`, description: 'Connect your own apps with a simple API.' };
const Code = ({ children }: { children: string }) => <pre className="overflow-x-auto rounded-xl border border-line bg-[#0B0D14] p-5 text-[12.5px] leading-6 text-slate-200"><code className="!bg-transparent !p-0 font-mono">{children}</code></pre>;

export default async function Developers() {
  let signedIn = false;
  try { signedIn = !!(await sessionClient().auth.getUser()).data.user; } catch {}
  return (
    <div className="themed min-h-screen">
      <SiteHeader signedIn={signedIn} />
      <main className="mx-auto max-w-[900px] px-5 py-20">
        <Reveal><span className="pill !bg-brand-soft !text-brand"><Code2 size={13} className="mr-1.5" /> API</span>
          <h1 className="mt-4 !text-[46px] !leading-[1.08] !tracking-[-0.04em]">Connect your own apps</h1>
          <p className="mt-4 text-[17px] leading-8 text-ink-2">Create an API key for a brand in its settings, then call {SITE.name} from your website or backend.</p></Reveal>
        <Reveal className="mt-12"><h2 className="!mt-0 text-[22px]">Track an event</h2><p className="mb-3 mt-2 text-[14px] text-ink-2">Adds or updates the contact and runs any automation for that event, such as a welcome email. Reuse the same <code>event_id</code> on retries and nobody is emailed twice.</p>
          <Code>{`POST /api/v1/events
Authorization: Bearer mfk_...

{
  "event": "user.signed_up",
  "email": "ada@example.com",
  "first_name": "Ada",
  "event_id": "user_123"
}`}</Code></Reveal>
        <Reveal className="mt-12"><h2 className="!mt-0 text-[22px]">Send a transactional email</h2><p className="mb-3 mt-2 text-[14px] text-ink-2">Sends one of your transactional templates by name.</p>
          <Code>{`POST /api/v1/send
Authorization: Bearer mfk_...

{
  "template": "Order confirmation",
  "to": "ada@example.com",
  "data": { "order": "1042" },
  "idempotency_key": "order-1042"
}`}</Code></Reveal>
      </main>
      <SiteFooter />
    </div>
  );
}
