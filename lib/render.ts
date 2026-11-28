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

export function withFooter(html: string, opts: { unsubscribeUrl: string; address?: string | null; brand: string }) {
  const footer = `
<div style="margin-top:32px;padding-top:16px;border-top:1px solid #e5e5e5;font:12px/1.5 Arial,sans-serif;color:#777;text-align:center">
  You're receiving this because you signed up to ${esc(opts.brand)}.<br>
  ${opts.address ? esc(opts.address) + '<br>' : ''}
  <a href="${opts.unsubscribeUrl}" style="color:#777">Unsubscribe</a>
</div>`;
  return html.includes('</body>') ? html.replace('</body>', `${footer}</body>`) : html + footer;
}
