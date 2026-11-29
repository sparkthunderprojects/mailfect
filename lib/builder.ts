// Email builder core: pure functions (no Node APIs) so the same code renders the live preview
// in the browser and the final email on the server. Output is table-based, inline-styled HTML
// that survives Gmail/Outlook/Apple Mail.

export type BlockType = 'logo' | 'heading' | 'text' | 'image' | 'button' | 'divider' | 'spacer' | 'columns' | 'product' | 'social' | 'rss' | 'html' | 'form';
export type Block = { id: string; type: BlockType; p: Record<string, string>; show_tag?: string };
export type Design = { blocks: Block[]; width?: number };
export type Kit = { brand_slug?: string; app_url?: string; logo_url?: string; primary?: string; text?: string; bg?: string; font?: string; radius?: number };

export type Field = { key: string; label: string; kind: 'text' | 'textarea' | 'select' | 'image' | 'color' | 'number'; options?: string[]; hint?: string };

export const BLOCKS: Record<BlockType, { label: string; defaults: Record<string, string>; fields: Field[] }> = {
  logo: { label: 'Logo', defaults: { align: 'center', width: '140' }, fields: [
    { key: 'src', label: 'Logo image (blank = brand kit logo)', kind: 'image' },
    { key: 'align', label: 'Align', kind: 'select', options: ['left', 'center', 'right'] },
    { key: 'width', label: 'Width (px)', kind: 'number' }] },
  heading: { label: 'Heading', defaults: { text: 'Your headline here', size: 'large', align: 'left' }, fields: [
    { key: 'text', label: 'Text', kind: 'text' },
    { key: 'size', label: 'Size', kind: 'select', options: ['small', 'medium', 'large'] },
    { key: 'align', label: 'Align', kind: 'select', options: ['left', 'center', 'right'] }] },
  text: { label: 'Text', defaults: { text: 'Write something. Use {{first_name}} to personalise. **bold** and [link text](https://example.com) work too.', align: 'left' }, fields: [
    { key: 'text', label: 'Text', kind: 'textarea', hint: '**bold**, [link](https://…), blank line = new paragraph' },
    { key: 'align', label: 'Align', kind: 'select', options: ['left', 'center', 'right'] }] },
  image: { label: 'Image', defaults: { src: '', alt: '', link: '' }, fields: [
    { key: 'src', label: 'Image', kind: 'image' },
    { key: 'alt', label: 'Alt text', kind: 'text' },
    { key: 'link', label: 'Link (optional)', kind: 'text' }] },
  button: { label: 'Button', defaults: { label: 'Click here', url: 'https://example.com', align: 'center' }, fields: [
    { key: 'label', label: 'Label', kind: 'text' }, { key: 'url', label: 'Link', kind: 'text' },
    { key: 'align', label: 'Align', kind: 'select', options: ['left', 'center', 'right'] },
    { key: 'color', label: 'Colour (blank = brand kit)', kind: 'color' }] },
  divider: { label: 'Divider', defaults: {}, fields: [] },
  spacer: { label: 'Spacer', defaults: { height: '24' }, fields: [{ key: 'height', label: 'Height (px)', kind: 'number' }] },
  columns: { label: '2 columns', defaults: { left_title: 'Left', left_text: 'Describe this side.', right_title: 'Right', right_text: 'Describe this side.' }, fields: [
    { key: 'left_image', label: 'Left image', kind: 'image' }, { key: 'left_title', label: 'Left title', kind: 'text' }, { key: 'left_text', label: 'Left text', kind: 'textarea' },
    { key: 'right_image', label: 'Right image', kind: 'image' }, { key: 'right_title', label: 'Right title', kind: 'text' }, { key: 'right_text', label: 'Right text', kind: 'textarea' }] },
  product: { label: 'Product', defaults: { title: 'Product name', price: '£0.00', description: 'A short description.', label: 'Shop now', url: 'https://example.com' }, fields: [
    { key: 'image', label: 'Image', kind: 'image' }, { key: 'title', label: 'Name', kind: 'text' }, { key: 'price', label: 'Price', kind: 'text' },
    { key: 'description', label: 'Description', kind: 'textarea' }, { key: 'label', label: 'Button label', kind: 'text' }, { key: 'url', label: 'Link', kind: 'text' }] },
  social: { label: 'Social links', defaults: {}, fields: ['facebook', 'instagram', 'x', 'youtube', 'linkedin', 'tiktok'].map((k) => ({ key: k, label: k[0].toUpperCase() + k.slice(1) + ' URL', kind: 'text' as const })) },
  rss: { label: 'Blog / RSS feed', defaults: { url: '', count: '3' }, fields: [
    { key: 'url', label: 'Feed URL', kind: 'text', hint: 'Latest posts are pulled in when the email is sent' },
    { key: 'count', label: 'How many posts', kind: 'number' }] },
  form: { label: 'Sign-up form', defaults: { form: '', height: '320' }, fields: [
    { key: 'form', label: 'Form slug', kind: 'text', hint: 'The short name of a form from the Forms page' },
    { key: 'height', label: 'Height (px)', kind: 'number' }] },
  html: { label: 'Custom HTML', defaults: { code: '<p>Custom HTML</p>' }, fields: [{ key: 'code', label: 'HTML', kind: 'textarea' }] },
};

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const url = (u: string | undefined) => { const t = (u ?? '').trim(); return /^(https?:\/\/|mailto:|tel:)/i.test(t) || /^\{\{[\w.]+\}\}$/.test(t) ? esc(t) : '#'; };
const imgUrl = (u: string | undefined) => (/^https:\/\//i.test((u ?? '').trim()) ? esc(u!.trim()) : '');
const num = (v: string | undefined, d: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Number(v) || d));
const hex = (c: string | undefined, d: string) => (/^#[0-9a-f]{3,8}$/i.test(c ?? '') ? c! : d);
const tagOk = (t: string) => t.trim().toLowerCase().replace(/^(!?)[^a-z0-9 _-]*/, '$1').replace(/[^a-z0-9 _!-]/g, '');

// Escapes, then allows **bold**, [text](url) and paragraph breaks. Merge tags ({{first_name}}) pass through.
export function richText(s: string, link: string): string {
  return esc(s || '')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, (_, t, u) => `<a href="${u}" style="color:${link};text-decoration:underline">${t}</a>`)
    .split(/\n{2,}/).map((p) => p.replace(/\n/g, '<br>')).join('</p><p style="margin:0 0 12px">');
}

function renderBlock(b: Block, k: Required<Kit> & { logo_url: string }, preview: boolean, web = false): string {
  const p = { ...BLOCKS[b.type].defaults, ...b.p };
  const font = k.font;
  const al = ['left', 'center', 'right'].includes(p.align) ? p.align : 'left';
  const pad = 'padding:8px 24px';
  switch (b.type) {
    case 'logo': {
      const src = imgUrl(p.src) || imgUrl(k.logo_url);
      return src ? `<td align="${al}" style="${pad}"><img src="${src}" width="${num(p.width, 140, 40, 400)}" alt="" style="display:inline-block;border:0;max-width:100%;height:auto"></td>`
        : `<td style="${pad};color:#999;font:13px ${font}" align="${al}">${preview ? 'Add a logo in Brand kit or choose an image' : ''}</td>`;
    }
    case 'heading': {
      const size = { small: 18, medium: 24, large: 32 }[p.size as 'small'] ?? 32;
      return `<td style="${pad}" align="${al}"><h1 style="margin:0;font:700 ${size}px/1.25 ${font};color:${k.text}">${esc(p.text)}</h1></td>`;
    }
    case 'text':
      return `<td style="${pad};font:16px/1.6 ${font};color:${k.text}" align="${al}"><p style="margin:0 0 12px">${richText(p.text, k.primary)}</p></td>`;
    case 'image': {
      const src = imgUrl(p.src);
      if (!src) return `<td style="${pad};color:#999;font:13px ${font}" align="center">${preview ? 'Choose an image' : ''}</td>`;
      const img = `<img src="${src}" alt="${esc(p.alt)}" width="552" style="display:block;border:0;width:100%;max-width:100%;height:auto">`;
      return `<td style="${pad}">${p.link ? `<a href="${url(p.link)}">${img}</a>` : img}</td>`;
    }
    case 'button':
      return `<td align="${al}" style="${pad}"><table role="presentation" cellspacing="0" cellpadding="0" border="0"><tr><td align="center" bgcolor="${hex(p.color, k.primary)}" style="border-radius:${k.radius}px"><a href="${url(p.url)}" style="display:inline-block;padding:12px 26px;font:600 16px ${font};color:#ffffff;text-decoration:none;border-radius:${k.radius}px">${esc(p.label)}</a></td></tr></table></td>`;
    case 'divider':
      return `<td style="${pad}"><hr style="border:0;border-top:1px solid #e5e5e5;margin:0"></td>`;
    case 'spacer':
      return `<td height="${num(p.height, 24, 4, 120)}" style="font-size:0;line-height:${num(p.height, 24, 4, 120)}px">&nbsp;</td>`;
    case 'columns': {
      const col = (side: 'left' | 'right') => {
        const im = imgUrl(p[`${side}_image`]);
        return `<td class="mf-col" valign="top" width="50%" style="padding:8px 12px">${im ? `<img src="${im}" width="264" alt="" style="display:block;border:0;width:100%;height:auto;margin-bottom:8px">` : ''}${p[`${side}_title`] ? `<h3 style="margin:0 0 6px;font:700 18px/1.3 ${font};color:${k.text}">${esc(p[`${side}_title`])}</h3>` : ''}<p style="margin:0;font:15px/1.55 ${font};color:${k.text}">${richText(p[`${side}_text`], k.primary)}</p></td>`;
      };
      return `<td style="padding:8px 12px"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0"><tr>${col('left')}${col('right')}</tr></table></td>`;
    }
    case 'product': {
      const im = imgUrl(p.image);
      return `<td style="${pad}"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border:1px solid #e5e5e5;border-radius:${k.radius}px"><tr><td style="padding:16px" align="center">${im ? `<img src="${im}" width="320" alt="${esc(p.title)}" style="display:block;border:0;max-width:100%;height:auto;margin:0 auto 12px">` : ''}<div style="font:700 18px ${font};color:${k.text}">${esc(p.title)}</div><div style="font:600 16px ${font};color:${k.primary};margin:4px 0 8px">${esc(p.price)}</div><div style="font:15px/1.5 ${font};color:${k.text};margin-bottom:14px">${richText(p.description, k.primary)}</div><a href="${url(p.url)}" style="display:inline-block;padding:10px 22px;background:${k.primary};color:#fff;font:600 15px ${font};text-decoration:none;border-radius:${k.radius}px">${esc(p.label)}</a></td></tr></table></td>`;
    }
    case 'social': {
      const links = ['facebook', 'instagram', 'x', 'youtube', 'linkedin', 'tiktok'].filter((n) => /^https?:\/\//i.test(p[n] ?? ''))
        .map((n) => `<a href="${url(p[n])}" style="color:${k.primary};font:600 14px ${font};text-decoration:none;margin:0 8px">${n === 'x' ? 'X' : n[0].toUpperCase() + n.slice(1)}</a>`);
      return `<td align="center" style="${pad}">${links.join('') || (preview ? '<span style="color:#999;font:13px Arial">Add social URLs</span>' : '')}</td>`;
    }
    case 'rss': {
      const feed = (p.url ?? '').trim();
      if (!/^https?:\/\//i.test(feed)) return `<td style="${pad};color:#999;font:13px ${font}" align="center">${preview ? 'Add a feed URL' : ''}</td>`;
      if (preview) return `<td style="${pad}"><div style="border:1px dashed #bbb;padding:14px;font:14px ${font};color:#666;text-align:center">Latest ${num(p.count, 3, 1, 10)} posts from<br>${esc(feed)}<br><em>(pulled in when the email is sent)</em></div></td>`;
      return `<td style="${pad}"><!--mf-rss:${encodeURIComponent(feed)}|${num(p.count, 3, 1, 10)}|${k.primary}|${k.text}|${encodeURIComponent(font)}--></td>`;
    }
    case 'form': {
      const slug = (p.form ?? '').trim().replace(/[^a-z0-9-]/gi, '');
      if (!slug || !k.brand_slug) return `<td style="${pad};color:#999;font:13px ${font}" align="center">${preview ? 'Enter a form slug' : ''}</td>`;
      const src = `${k.app_url}/f/${k.brand_slug}/${slug}`;
      if (preview) return `<td style="${pad}"><div style="border:1px dashed #bbb;padding:14px;font:14px ${font};color:#666;text-align:center">Sign-up form “${esc(slug)}” appears here on the live page</div></td>`;
      if (web) return `<td style="${pad}"><iframe src="${esc(src)}" title="Sign up" style="width:100%;height:${num(p.height, 320, 160, 900)}px;border:0"></iframe></td>`;
      return `<td align="center" style="${pad}"><a href="${esc(src)}" style="display:inline-block;padding:12px 26px;background:${k.primary};color:#fff;font:600 16px ${font};text-decoration:none;border-radius:${k.radius}px">Sign up</a></td>`;
    }
    case 'html':
      return `<td style="${pad}">${p.code ?? ''}</td>`;
  }
}

export function renderDesign(design: Design | null | undefined, kit: Kit = {}, opts: { preview?: boolean; web?: boolean; title?: string } = {}): string {
  const k = {
    brand_slug: kit.brand_slug ?? '', app_url: (kit.app_url ?? '').replace(/\/$/, ''),
    primary: hex(kit.primary, '#5b5bd6'), text: hex(kit.text, '#1a1a1a'), bg: hex(kit.bg, '#f4f4f5'),
    font: kit.font?.replace(/[^\w ,'-]/g, '') || 'Arial, Helvetica, sans-serif', radius: num(String(kit.radius ?? ''), 6, 0, 30), logo_url: kit.logo_url ?? '',
  };
  const rows = (design?.blocks ?? []).map((b) => {
    if (!BLOCKS[b.type]) return '';
    let row = `<tr>${renderBlock(b, k, !!opts.preview, !!opts.web)}</tr>`;
    const tag = b.show_tag ? tagOk(b.show_tag) : '';
    if (tag && tag !== '!') {
      row = opts.preview
        ? `<tr><td style="padding:0 24px"><div style="font:11px Arial;color:#b45309;background:#fef3c7;padding:2px 8px;border-radius:4px;display:inline-block">${tag.startsWith('!') ? 'Hidden from tag' : 'Only for tag'}: ${esc(tag.replace('!', ''))}</div></td></tr>${row}`
        : `<!--mf-if:${tag}-->${row}<!--mf-end-->`;
    }
    return row;
  }).join('');
  const w = opts.web ? 720 : 600;
  return `<!doctype html><html><head><meta charset="utf-8">${opts.title ? `<title>${esc(opts.title)}</title>` : ''}<meta name="viewport" content="width=device-width,initial-scale=1"><style>@media (max-width:620px){.mf-col{display:block!important;width:100%!important}}</style></head><body style="margin:0;padding:0;background:${k.bg}"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="${k.bg}"><tr><td align="center" style="padding:24px 12px"><table role="presentation" width="${w}" cellspacing="0" cellpadding="0" border="0" bgcolor="#ffffff" style="width:${w}px;max-width:100%;background:#ffffff;border-radius:${k.radius}px">${rows}</table></td></tr></table></body></html>`;
}

// Per-contact dynamic content: keep a block only if the contact has the tag (or lacks it, for "!tag").
export function applyConditions(html: string, tags: string[] = []): string {
  if (!html.includes('<!--mf-if:')) return html;
  const have = new Set(tags.map((t) => t.toLowerCase()));
  return html.replace(/<!--mf-if:(!?[a-z0-9 _-]+)-->([\s\S]*?)<!--mf-end-->/g, (_, tag: string, inner: string) =>
    (tag.startsWith('!') ? !have.has(tag.slice(1)) : have.has(tag)) ? inner : '');
}

export const newId = () => Math.random().toString(36).slice(2, 10);
export const newBlock = (type: BlockType): Block => ({ id: newId(), type, p: { ...BLOCKS[type].defaults } });
