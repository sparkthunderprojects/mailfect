// Replaces <!--mf-rss:...--> placeholders (from the builder's Blog/RSS block) with the latest feed items.
const dec = (s: string) => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const strip = (s: string) => dec(s).replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

async function fetchItems(feed: string, count: number) {
  try {
    const res = await fetch(feed, { signal: AbortSignal.timeout(6000), headers: { 'user-agent': 'Sparkcampaign/1.0' } });
    if (!res.ok) return [];
    const xml = (await res.text()).slice(0, 500_000);
    const blocks = xml.match(/<(item|entry)[\s>][\s\S]*?<\/\1>/g) ?? [];
    return blocks.slice(0, count).map((it) => {
      const title = strip((it.match(/<title[^>]*>([\s\S]*?)<\/title>/) ?? [])[1] ?? '');
      const link = dec((it.match(/<link[^>]*href="([^"]+)"/) ?? it.match(/<link[^>]*>([\s\S]*?)<\/link>/) ?? [])[1] ?? '').trim();
      const sum = strip((it.match(/<(?:description|summary|content[^>]*)>([\s\S]*?)<\/(?:description|summary|content)>/) ?? [])[1] ?? '').slice(0, 220);
      return { title, link, sum };
    }).filter((i) => i.title && /^https?:\/\//.test(i.link));
  } catch { return []; }
}

export async function expandRss(html: string): Promise<string> {
  const re = /<!--mf-rss:([^|]*)\|(\d+)\|([^|]*)\|([^|]*)\|([^>]*?)-->/g;
  const found = [...html.matchAll(re)];
  if (!found.length) return html;
  let out = html;
  for (const m of found) {
    const [full, feedEnc, count, primary, text, fontEnc] = m;
    const font = decodeURIComponent(fontEnc);
    const items = await fetchItems(decodeURIComponent(feedEnc), Number(count) || 3);
    const body = items.map((i) => `<div style="margin:0 0 16px"><a href="${esc(i.link)}" style="font:700 18px ${font};color:${primary};text-decoration:none">${esc(i.title)}</a>${i.sum ? `<div style="font:15px/1.5 ${font};color:${text};margin-top:4px">${esc(i.sum)}…</div>` : ''}</div>`).join('');
    out = out.replace(full, body);
  }
  return out;
}
