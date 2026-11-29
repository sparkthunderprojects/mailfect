export type Article = { slug: string; title: string; summary: string; body: string[] };
// Plain paragraphs; a line starting with "• " becomes a bullet.
export const ARTICLES: Article[] = [
  { slug: 'first-campaign', title: 'Send your first campaign', summary: 'From a blank page to a delivered email.', body: [
    'First add a postal address under Settings. It is a legal requirement for marketing email, and Sparkcampaign will refuse to send without it.',
    'Add contacts (Contacts → Import, or collect sign-ups with a Form). Then go to Campaigns, create one, and click "Open in builder" to design it with blocks.',
    'Always use "Send test to me" first. When you are happy, choose an audience (everyone, a list or a segment) and either Send now or pick a time to schedule it.',
    '• Scheduled times use your own local time.',
    '• Every email gets an unsubscribe link and your address added automatically.' ] },
  { slug: 'importing-contacts', title: 'Importing and cleaning contacts', summary: 'CSV import, consent, and what happens to unsubscribes.', body: [
    'Use a CSV with an "email" column. first_name and last_name are optional. You must tick the box confirming these people gave permission.',
    'People who unsubscribed, bounced or complained are never overwritten or re-subscribed by an import.',
    'To tidy a list, tag people who have not opened recently as "inactive" (Contacts → Tag inactive) and leave them out of future sends.' ] },
  { slug: 'forms-and-pages', title: 'Sign-up forms, landing pages and surveys', summary: 'Collect subscribers without writing code.', body: [
    'Forms can be shared as a link, embedded in an iframe or a popup, or shown as a QR code. Each form can add people to a list and tag them.',
    'Landing pages are built with the same builder as emails and live at a public address under your brand. Surveys collect answers you can read in the survey screen.',
    'With double opt-in on (Settings), new sign-ups get a confirmation email and are only emailed after they click it.' ] },
  { slug: 'journeys', title: 'Automated journeys', summary: 'Welcome series and follow-ups that run by themselves.', body: [
    'A journey starts when someone signs up, gets a tag, or an event arrives from your own app. Steps can send an email, wait, branch (opened / clicked / has tag) or add and remove tags.',
    'Start from a preset (welcome series, win-back) and edit it. Pause a journey at any time; people already inside wait where they are.',
    'A journey checks every minute, so a wait of "minutes" is accurate to about a minute.' ] },
  { slug: 'reports', title: 'Reading your reports', summary: 'Opens, clicks, revenue and growth.', body: [
    'Open rates are estimates: Apple Mail loads images automatically, which inflates opens. Clicks are the more reliable signal.',
    'The click map shows your email with the number of people who clicked each link. Reports → Compare lets you put up to five campaigns side by side.',
    'Revenue is credited to the campaign a customer clicked most recently in the 30 days before buying. Connect a shop under Integrations, or call the revenue API.' ] },
  { slug: 'integrations', title: 'Connecting other tools', summary: 'Webhooks, Zapier, Shopify, WooCommerce and the API.', body: [
    'Webhooks send events (subscribed, unsubscribed, opened, clicked, campaign sent, order recorded) to any https address, signed so you can verify them. Zapier, Make and n8n can receive them with a "Catch Hook" step.',
    'To send people in, create an API key under Settings and POST to /api/v1/contacts. Only send people who agreed to hear from you.',
    'Shopify and WooCommerce: Integrations → Connect a shop, then paste the URL and secret into the shop\'s webhook settings.' ] },
  { slug: 'team-and-security', title: 'Team, roles and two-factor sign-in', summary: 'Who can do what, and keeping your account safe.', body: [
    'Admins manage everything, including team, billing, API keys and integrations. Editors create and send campaigns and manage contacts. Viewers can look but not change anything.',
    'Invite people from Team. You get a one-time link that works for 7 days; the person sets their own password.',
    'Turn on two-factor sign-in under Account & security using any authenticator app. The Audit log (admins) records who changed what.' ] },
  { slug: 'sms-social-ai', title: 'Texts, social, ads, AI and the phone app', summary: 'The extras and what each one needs.', body: [
    'Text messages (SMS/MMS) need a Twilio account; Write with AI needs an Anthropic key; Google sign-in needs a Google OAuth client. The Connect services screen shows what is connected and lists the exact steps.',
    'Only text people who agreed to receive texts: tick "agreed to receive marketing text messages" on their profile. STOP replies switch people off automatically.',
    'Social & ads: make a sent campaign public to get a shareable web page, and download a hashed audience file for Meta or Google ads. Download mailing labels for postcards.',
    'To use Sparkcampaign like an app, open it on your phone and choose Add to Home Screen.' ] },
  { slug: 'deliverability', title: 'Getting your emails into the inbox', summary: 'Sender setup and good habits.', body: [
    'Send from a domain you own with SPF and DKIM set up (in your email provider). Keep your From address consistent.',
    'Only email people who asked. Remove bounces and complaints (Sparkcampaign does this automatically) and stop mailing people who never open.',
    'Avoid all-capital subjects, lots of exclamation marks and image-only emails.',
    'Every draft campaign shows a deliverability check with a risk score and what to fix. The Deliverability screen checks your SPF, DKIM and DMARC records and tracks bounce and complaint rates (aim for bounces under 2% and complaints under 0.1%).',
    'Ramp up gradually on a new domain or after a long pause: start with your most engaged people. A dedicated IP is only worth considering at several thousand emails a day; see the Deliverability screen.' ] },
];
