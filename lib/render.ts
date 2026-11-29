const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// {{first_name}} style merge tags. Values are HTML-escaped; unknown tags
// render empty, so a missing name never shows "{{first_name}}" to a reader.
export function merge(template: string, data: Record<string, unknown>, html = true): string {
  return template.replace(/\{\{\s*([a-zA-Z0-9_.]+)\s*\}\}/g, (_, key: string) => {
    const v = key.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown> | undefined)?.[k], data);
    const s = v == null ? '' : String(v);
    return html ? esc(s) : s;
  });
}

export function withFooter(html: string, opts: { unsubscribeUrl: string; preferencesUrl?: string; address?: string | null; brand: string }) {
  const footer = `
<div style="margin-top:32px;padding-top:16px;border-top:1px solid #e5e5e5;font:12px/1.5 Arial,sans-serif;color:#777;text-align:center">
  You're receiving this because you signed up to ${esc(opts.brand)}.<br>
  ${opts.address ? esc(opts.address) + '<br>' : ''}
  ${opts.preferencesUrl ? `<a href="${opts.preferencesUrl}" style="color:#777">Update preferences</a> &nbsp;·&nbsp; ` : ''}<a href="${opts.unsubscribeUrl}" style="color:#777">Unsubscribe</a>
</div>`;
  // A template can place the footer itself with <!--footer-->, inside its own
  // dark or coloured container; it then gets colours that suit a dark design.
  if (html.includes('<!--footer-->')) {
    const dark = footer.replace('margin-top:32px;padding-top:16px;border-top:1px solid #e5e5e5', 'padding-top:16px;border-top:1px solid #26262a').replace(/#777/g, '#8e8a7f');
    return html.replace('<!--footer-->', dark);
  }
  return html.includes('</body>') ? html.replace('</body>', `${footer}</body>`) : html + footer;
}

// Plain-text alternative generated from the HTML, so every email has both parts.
export function htmlToText(html: string): string {
  return html
    .replace(/<(style|script|head)[\s\S]*?<\/\1>/gi, '')
    .replace(/<a [^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi, (_, h: string, t: string) => `${t.replace(/<[^>]+>/g, '').trim()} (${h})`)
    .replace(/<br\s*\/?>|<\/(p|div|h[1-6]|li|tr)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ').replace(/&rsquo;|&lsquo;/g, "'").replace(/&rdquo;|&ldquo;/g, '"').replace(/&mdash;|&ndash;/g, '-').replace(/&hellip;/g, '...').replace(/&#(\d+);/g, (_, n: string) => String.fromCharCode(Number(n))).replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}
