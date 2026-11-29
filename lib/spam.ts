// A transparent, rule-based pre-send check. It is a guide, not a guarantee: no tool can promise inbox placement.
export type Issue = { severity: 'high' | 'medium' | 'low'; msg: string; fix: string };
export type SpamReport = { score: number; label: 'Good' | 'Fair' | 'Risky'; issues: Issue[] };

const PTS = { high: 22, medium: 9, low: 3 } as const;
const SPAM_WORDS = ['free', 'act now', 'limited time', 'urgent', 'winner', 'you won', 'congratulations', 'guarantee', 'guaranteed', 'no obligation', 'risk-free', 'click here', 'buy now', 'order now', '100%', 'cash', 'earn money', 'make money', 'double your', 'no cost', 'special promotion', "don't miss", 'once in a lifetime', 'cheap', 'lowest price', 'credit card', 'viagra', 'casino', 'lottery', 'apply now', 'miracle'];
const SHORTENERS = ['bit.ly', 'tinyurl.com', 't.co', 'goo.gl', 'ow.ly', 'is.gd', 'buff.ly', 'rebrand.ly', 'cutt.ly'];
const FREEMAIL = ['gmail.com', 'googlemail.com', 'yahoo.com', 'outlook.com', 'hotmail.com', 'live.com', 'icloud.com', 'aol.com', 'post.com', 'mail.com', 'proton.me', 'protonmail.com'];

const textOf = (html: string) => html.replace(/<(style|script)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
const count = (s: string, re: RegExp) => (s.match(re) ?? []).length;
const upperRatio = (s: string) => { const l = s.replace(/[^a-zA-Z]/g, ''); return l.length ? l.replace(/[^A-Z]/g, '').length / l.length : 0; };
const host = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, '').toLowerCase(); } catch { return ''; } };

export function checkSpam(a: { subject: string; html: string; fromEmail?: string; hasAddress?: boolean; audience?: number; biggestPrevious?: number }): SpamReport {
  const issues: Issue[] = [];
  const add = (severity: Issue['severity'], msg: string, fix: string) => issues.push({ severity, msg, fix });
  const subject = a.subject.trim(); const html = a.html; const text = textOf(html); const lower = (subject + ' ' + text).toLowerCase();

  // Subject
  if (!subject) add('high', 'The subject line is empty.', 'Write a clear subject that says what the email is about.');
  if (subject.length > 78) add('low', `The subject is ${subject.length} characters long and will be cut off on phones.`, 'Aim for under 60 characters.');
  if (subject.replace(/[^a-zA-Z]/g, '').length >= 8 && upperRatio(subject) > 0.6) add('high', 'The subject is mostly CAPITAL LETTERS.', 'Use normal sentence case.');
  if (count(subject, /[!?]/g) >= 2) add('medium', 'The subject has several exclamation or question marks.', 'Use at most one.');
  if (/[$£€]{2,}|[$£€]\s?\d{3,}/.test(subject)) add('medium', 'The subject shouts about money.', 'Describe the benefit without money symbols.');
  if (/^(re|fwd?):/i.test(subject)) add('high', 'The subject starts with a fake "Re:" or "Fwd:".', 'Remove it: pretending to be a reply is treated as deceptive.');
  if (count(subject, /\p{Extended_Pictographic}/gu) > 3) add('low', 'The subject has many emoji.', 'One or two is plenty.');

  // Trigger phrases
  const hits = SPAM_WORDS.filter((w) => new RegExp(`(^|[^a-z])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^a-z])`, 'i').test(lower));
  if (hits.length >= 4) add('high', `Many spammy phrases: ${hits.slice(0, 6).join(', ')}.`, 'Reword in plain language; keep one clear offer.');
  else if (hits.length >= 2) add('medium', `Some spammy phrases: ${hits.join(', ')}.`, 'Reword where you can.');
  else if (hits.length === 1) add('low', `Spam-trigger phrase: "${hits[0]}".`, 'Fine on its own, but avoid stacking them.');

  // Body style
  if (text.length > 120 && upperRatio(text) > 0.35) add('medium', 'A lot of the body is in capital letters.', 'Use capitals sparingly.');
  if (count(text, /!/g) > 5) add('medium', 'More than five exclamation marks in the body.', 'Cut back to one or two.');
  const imgs = count(html, /<img\b/gi);
  if (imgs > 0 && text.length < 150 * Math.max(1, imgs) && text.length < 400) add('high', 'The email is mostly images with very little text.', 'Add real text; image-only emails are filtered heavily and blank when images are blocked.');
  const noAlt = (html.match(/<img\b[^>]*>/gi) ?? []).filter((t) => !/\balt\s*=\s*"[^"]+"/i.test(t)).length;
  if (noAlt > 0) add('low', `${noAlt} image${noAlt > 1 ? 's have' : ' has'} no alt text.`, 'Add short alt text (also helps accessibility).');
  if (text.length < 40 && imgs === 0) add('medium', 'There is almost no text.', 'Add a couple of sentences of real content.');

  // Links
  const links = [...html.matchAll(/<a\b[^>]*?href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi)].map((m) => ({ href: m[1], label: textOf(m[2]) }));
  const real = links.filter((l) => /^https?:\/\//i.test(l.href));
  if (real.length > 15) add('low', `${real.length} links.`, 'Fewer, clearer links work better.');
  const short = real.filter((l) => SHORTENERS.includes(host(l.href)));
  if (short.length) add('high', 'Link shorteners (bit.ly etc.) are used.', 'Use your full web address; shorteners are abused by spammers.');
  const mismatch = real.filter((l) => /^(https?:\/\/|www\.)/i.test(l.label) && host(l.label.startsWith('www') ? 'http://' + l.label : l.label) && host(l.label.startsWith('www') ? 'http://' + l.label : l.label) !== host(l.href));
  if (mismatch.length) add('high', 'A link shows one web address but goes to another.', 'Make the visible text match the destination, or use words like "Read more".');
  if (real.some((l) => /^http:\/\//i.test(l.href))) add('medium', 'Some links use http:// rather than https://.', 'Use secure https links.');
  if (real.some((l) => /^https?:\/\/\d{1,3}(\.\d{1,3}){3}/.test(l.href))) add('high', 'A link points at a raw IP address.', 'Link to a proper domain name.');

  // Dangerous / hidden
  if (/<script\b|<iframe\b|<form\b|<object\b|<embed\b|javascript:/i.test(html)) add('high', 'The HTML contains scripts, forms or embedded frames.', 'Remove them; mail apps block these and spam filters penalise them.');
  if (/display\s*:\s*none|font-size\s*:\s*0|visibility\s*:\s*hidden/i.test(html.replace(/<style[\s\S]*?<\/style>/gi, (m) => m)) && !/preheader|preview/i.test(html)) add('medium', 'Hidden text detected.', 'Hidden text is a classic spam trick. Remove it (a short preheader is fine).');
  const kb = Buffer.byteLength(html, 'utf8') / 1024;
  if (kb > 100) add('high', `The HTML is ${Math.round(kb)} KB. Gmail cuts off messages over about 102 KB.`, 'Shorten the email or remove heavy styling.');
  else if (kb > 80) add('low', `The HTML is ${Math.round(kb)} KB, close to Gmail's 102 KB cut-off.`, 'Trim a little to be safe.');

  // Sender
  if (a.hasAddress === false) add('high', 'Your brand has no postal address.', 'Add one in Settings (legally required for marketing email).');
  const fd = (a.fromEmail ?? '').split('@')[1]?.toLowerCase();
  if (fd && FREEMAIL.includes(fd)) add('high', `You are sending from a free mailbox domain (${fd}).`, 'Send from your own domain; Gmail and Yahoo reject bulk mail from free-mail addresses.');

  // Volume spike
  if (a.audience && a.biggestPrevious !== undefined && a.audience > 500 && a.audience > Math.max(a.biggestPrevious, 100) * 5)
    add('medium', `This goes to ${a.audience.toLocaleString()} people, over 5× your biggest previous send.`, 'Ramp up gradually (see the warm-up plan under Deliverability) or send to your most engaged people first.');

  const score = Math.min(100, issues.reduce((t, i) => t + PTS[i.severity], 0));
  const order = { high: 0, medium: 1, low: 2 } as const;
  issues.sort((x, y) => order[x.severity] - order[y.severity]);
  return { score, label: score < 15 ? 'Good' : score < 35 ? 'Fair' : 'Risky', issues };
}
