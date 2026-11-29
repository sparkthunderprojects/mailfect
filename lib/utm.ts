// Adds utm_source / utm_medium / utm_campaign to outgoing web links so clicks show up in the
// receiving site's analytics. Links back to this app (unsubscribe, preferences, confirm), links
// that already carry utm_ parameters, mailto:/tel: and merge tags are left alone.
const slug = (s: string) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);

export function addUtm(html: string, p: { source: string; campaign: string }, appBase: string): string {
  const params = { utm_source: slug(p.source) || 'mailfect', utm_medium: 'email', utm_campaign: slug(p.campaign) || 'campaign' };
  return html.replace(/(<a\s[^>]*?href=")(https?:\/\/[^"#]+)([^"]*)(")/gi, (m, pre: string, url: string, rest: string, post: string) => {
    if (appBase && url.startsWith(appBase)) return m;
    if (/[?&]utm_/i.test(url + rest) || url.includes('{{')) return m;
    const sep = url.includes('?') ? '&amp;' : '?';
    return `${pre}${url}${sep}${Object.entries(params).map(([k, v]) => `${k}=${v}`).join('&amp;')}${rest}${post}`;
  });
}

// For matching clicks to links: the same URL without utm_ parameters or a trailing slash.
export function stripUtm(url: string): string {
  try {
    const u = new URL(url.replace(/&amp;/g, '&'));
    [...u.searchParams.keys()].filter((k) => k.startsWith('utm_')).forEach((k) => u.searchParams.delete(k));
    return (u.origin + u.pathname.replace(/\/$/, '') + u.search + u.hash).toLowerCase();
  } catch { return url.toLowerCase(); }
}
