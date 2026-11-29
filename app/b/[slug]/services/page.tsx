import { notFound } from 'next/navigation';
import { sessionClient } from '@/lib/supabase';

const has = (...n: string[]) => n.every((k) => !!process.env[k]);
type Svc = { name: string; unlocks: string; on: boolean; steps: string[]; cost: string };

export default async function Services(props: { params: Promise<{ slug: string }> }) {
  const params = await props.params;
  const db = sessionClient();
  const { data: brand } = await db.from('brands').select('id').eq('slug', params.slug).maybeSingle();
  if (!brand) notFound();
  const app = (process.env['NEXT_PUBLIC_APP_URL'] ?? 'https://your-mailfect-address').replace(/\/$/, '');
  const svcs: Svc[] = [
    { name: 'Resend (email delivery)', unlocks: 'Sending all email', on: has('RESEND_API_KEY'), cost: 'Free tier, then paid', steps: ['Already connected.'] },
    { name: 'Twilio', unlocks: 'Text messages (SMS) and picture messages (MMS)', on: has('TWILIO_ACCOUNT_SID', 'TWILIO_AUTH_TOKEN') && (has('TWILIO_FROM') || has('TWILIO_MESSAGING_SERVICE_SID')), cost: 'Pay per message plus a number rental. UK/US sending also needs sender registration (a few days).',
      steps: ['Create an account at twilio.com and buy a phone number that can text.', 'In the Twilio console copy the Account SID and Auth Token.', 'Add these secrets: TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM (your number, e.g. +447700900123).', `In Twilio, set your number's "A message comes in" webhook to ${app}/api/sms/inbound (HTTP POST) so STOP replies opt people out.`, 'Complete Twilio\'s sender registration for your country (US: A2P 10DLC) before sending to customers.'] },
    { name: 'Anthropic API', unlocks: 'Write with AI (subject lines and draft copy)', on: has('ANTHROPIC_API_KEY'), cost: 'Pay per use, a few pence per draft',
      steps: ['Create an account at console.anthropic.com and add a small amount of credit.', 'Create an API key.', 'Add the secret ANTHROPIC_API_KEY. (Optional: ANTHROPIC_MODEL to choose a different model.)'] },
    { name: 'Stripe', unlocks: 'Selling plans / taking payment for Sparkcampaign itself', on: has('STRIPE_SECRET_KEY'), cost: 'Fee per payment; only needed if you charge others to use Sparkcampaign',
      steps: ['Create an account at stripe.com.', 'Create two monthly products/prices (Starter, Pro) and copy each price ID.', 'Add secrets: STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, STRIPE_PRICE_STARTER, STRIPE_PRICE_PRO.', `In Stripe → Developers → Webhooks add ${app}/api/stripe/webhook for checkout.session.completed and customer.subscription.updated/deleted.`] },
    { name: 'Google sign-in (single sign-on)', unlocks: 'A "Sign in with Google" button for people already invited', on: process.env['GOOGLE_LOGIN_ENABLED'] === '1', cost: 'Free',
      steps: ['In Google Cloud Console create an OAuth client (type: Web application).', 'In Supabase → Authentication → Providers → Google, paste the client ID and secret, and copy the callback URL Supabase shows into the Google client.', `In Supabase → Authentication → URL Configuration add ${app}/auth/callback to the redirect URLs.`, 'Add the secret GOOGLE_LOGIN_ENABLED with the value 1.', 'Only people already in a brand can get in; strangers are rejected automatically. Company-wide SAML single sign-on is a paid Supabase feature (Pro plan or higher).'] },
    { name: 'Print-mail service (Lob, PostGrid…)', unlocks: 'Sending real postcards', on: false, cost: 'Pay per postcard',
      steps: ['Not built in. Download mailing labels from Social & ads and upload them to the print-mail service of your choice. If you want it automated later, tell me which service you signed up with.'] },
    { name: 'Meta / Google ad accounts', unlocks: 'Showing ads to your subscribers', on: false, cost: 'Your ad spend',
      steps: ['Use the hashed audience file from Social & ads in Meta Ads Manager (Audiences → Create → Custom audience → Customer list) or Google Ads (Audience manager → Customer Match). No connection is needed.'] },
  ];
  return (
    <>
      <h1>Connect services</h1>
      <p className="muted small">Some features need an account with another company. Each shows whether it is connected. "Secrets" are added in the Cloudflare dashboard: Workers & Pages → your Sparkcampaign worker → Settings → Variables and Secrets → Add (type: Secret). Then redeploy or wait a minute.</p>
      {svcs.map((s) => (
        <div key={s.name} className="card stack">
          <div className="row"><strong>{s.name}</strong><span className="pill">{s.on ? 'connected' : 'not connected'}</span></div>
          <span className="small">Unlocks: {s.unlocks}</span><span className="muted small">Cost: {s.cost}</span>
          {!s.on && <ol className="small" style={{ paddingLeft: 20, listStyle: 'decimal' }}>{s.steps.map((t, i) => <li key={i}>{t}</li>)}</ol>}
        </div>))}
      <div className="card stack"><strong>Phone app</strong><p className="small">Sparkcampaign is installable as an app: on your phone open it in the browser and choose "Add to Home Screen" (iPhone: Share → Add to Home Screen; Android Chrome: menu → Install app). A store app (App Store / Google Play) would need Apple and Google developer accounts and is not built.</p></div>
    </>
  );
}
