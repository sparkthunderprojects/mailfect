// DNS look-ups through Cloudflare's DNS-over-HTTPS (works from the server without any DNS library).
async function txt(name: string): Promise<string[] | null> {
  try {
    const r = await fetch(`https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(name)}&type=TXT`, { headers: { accept: 'application/dns-json' }, signal: AbortSignal.timeout(4000) });
    if (!r.ok) return null;
    const j = (await r.json()) as { Answer?: { type: number; data: string }[] };
    return (j.Answer ?? []).filter((a) => a.type === 16).map((a) => a.data.replace(/^"|"$/g, '').replace(/"\s*"/g, ''));
  } catch { return null; }
}

export type Check = { key: string; label: string; status: 'pass' | 'warn' | 'fail' | 'unknown'; detail: string; fix?: string };

export async function authChecks(domain: string): Promise<Check[]> {
  const [root, send, dkim, dmarc] = await Promise.all([txt(domain), txt(`send.${domain}`), txt(`resend._domainkey.${domain}`), txt(`_dmarc.${domain}`)]);
  const out: Check[] = [];
  const spfRoot = root?.find((t) => /^v=spf1/i.test(t)); const spfSend = send?.find((t) => /^v=spf1/i.test(t));
  if (root === null && send === null) out.push({ key: 'spf', label: 'SPF', status: 'unknown', detail: 'The DNS lookup did not answer. Try again in a minute.' });
  else if (spfSend && /amazonses\.com/.test(spfSend)) out.push({ key: 'spf', label: 'SPF', status: 'pass', detail: `send.${domain} authorises your email provider.` });
  else if (spfRoot && /amazonses\.com|resend/.test(spfRoot)) out.push({ key: 'spf', label: 'SPF', status: 'pass', detail: `${domain} authorises your email provider.` });
  else out.push({ key: 'spf', label: 'SPF', status: 'fail', detail: 'No SPF record for your email provider was found.', fix: `In your email provider's domain page, copy the SPF (TXT) record it shows for ${domain} (usually on send.${domain}) into your DNS.` });
  if (dkim === null) out.push({ key: 'dkim', label: 'DKIM', status: 'unknown', detail: 'The DNS lookup did not answer.' });
  else if (dkim.some((t) => /p=/.test(t))) out.push({ key: 'dkim', label: 'DKIM', status: 'pass', detail: `resend._domainkey.${domain} has a signing key.` });
  else out.push({ key: 'dkim', label: 'DKIM', status: 'fail', detail: 'No DKIM key found at resend._domainkey.', fix: 'Add the DKIM (TXT) record shown for your domain in your email provider, then wait for DNS to update.' });
  const d = dmarc?.find((t) => /^v=DMARC1/i.test(t));
  if (dmarc === null) out.push({ key: 'dmarc', label: 'DMARC', status: 'unknown', detail: 'The DNS lookup did not answer.' });
  else if (!d) out.push({ key: 'dmarc', label: 'DMARC', status: 'fail', detail: `No DMARC record at _dmarc.${domain}. Gmail and Yahoo expect one from bulk senders.`, fix: `Add a TXT record at _dmarc.${domain} with the value: v=DMARC1; p=none; rua=mailto:you@${domain}  (start with p=none, tighten later).` });
  else {
    const p = d.match(/p=(\w+)/i)?.[1]?.toLowerCase();
    out.push({ key: 'dmarc', label: 'DMARC', status: p === 'none' ? 'warn' : 'pass', detail: `Policy: ${p ?? 'unknown'}.`, fix: p === 'none' ? 'Monitoring only. Once reports look clean, move to p=quarantine.' : undefined });
  }
  return out;
}

export type Band = 'good' | 'warn' | 'bad' | 'none';
// Gmail/Yahoo ask bulk senders to keep spam complaints under 0.3% (ideally under 0.1%); bounces should stay under about 2%.
export const bounceBand = (pct: number, sent: number): Band => (sent < 20 ? 'none' : pct >= 2 ? 'bad' : pct >= 1 ? 'warn' : 'good');
export const complaintBand = (pct: number, sent: number): Band => (sent < 20 ? 'none' : pct >= 0.3 ? 'bad' : pct >= 0.1 ? 'warn' : 'good');
