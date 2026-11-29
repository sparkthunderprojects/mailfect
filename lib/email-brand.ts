import { admin } from './supabase';

export type Kit = { name: string; logo: string; art: string; artCaption: string; site: string; accent: string; accentText: string; dark: string; font: string; radius: number };

export const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// Black or white text, whichever reads better on the accent colour.
function readable(hex: string): string {
  const h = /^#[0-9a-f]{6}$/i.test(hex) ? hex.slice(1) : '5b5bd6';
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  return (r * 299 + g * 587 + b * 114) / 1000 > 150 ? '#111111' : '#ffffff';
}

export function kitFrom(name: string, k: Record<string, any> | null | undefined): Kit {
  const accent = /^#[0-9a-f]{6}$/i.test(k?.primary ?? '') ? k!.primary : '#5b5bd6';
  return {
    name, logo: /^https:\/\//.test(k?.logo_url ?? '') ? k!.logo_url : '',
    art: /^https:\/\//.test(k?.welcome_image ?? '') ? k!.welcome_image : '',
    artCaption: String(k?.welcome_caption ?? '').slice(0, 60),
    site: /^https:\/\//.test(k?.site_url ?? '') ? k!.site_url : '',
    accent, accentText: readable(accent),
    dark: /^#[0-9a-f]{6}$/i.test(k?.header_bg ?? '') ? k!.header_bg : '#111111',
    font: k?.font ?? 'Arial, Helvetica, sans-serif', radius: Number.isFinite(k?.radius) ? k!.radius : 4,
  };
}

export async function kitForBrand(brandId: string): Promise<Kit> {
  const { data } = await admin().from('brands').select('name, brand_kit').eq('id', brandId).maybeSingle();
  return kitFrom(data?.name ?? 'Email', data?.brand_kit);
}
export async function kitForContact(contactId: string): Promise<Kit> {
  const { data } = await admin().from('contacts').select('brand_id').eq('id', contactId).maybeSingle();
  return data ? kitForBrand(data.brand_id) : kitFrom('Email', null);
}

export function button(kit: Kit, url: string, label: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:26px 0"><tr><td bgcolor="${kit.accent}" style="background:${kit.accent};border-radius:${kit.radius}px"><a href="${url}" style="display:inline-block;padding:15px 34px;font:700 15px Arial,Helvetica,sans-serif;letter-spacing:1px;text-transform:uppercase;color:${kit.accentText};text-decoration:none">${esc(label)}</a></td></tr></table>`;
}

const logoOrName = (kit: Kit) => kit.logo
  ? `<img src="${kit.logo}" alt="${esc(kit.name)}" height="44" style="height:44px;width:auto;max-width:260px;display:block;margin:0 auto;border:0">`
  : `<span style="font:700 24px Arial,Helvetica,sans-serif;letter-spacing:3px;text-transform:uppercase;color:${kit.accent}">${esc(kit.name)}</span>`;

// A self-contained 600px email card: dark header band with the logo, accent rule, white body.
// (Marketing sends get the unsubscribe footer appended after it.)
export function emailCard(kit: Kit, o: { preheader?: string; heading: string; body: string }): string {
  return `<div style="display:none;max-height:0;overflow:hidden;opacity:0;font-size:1px">${esc(o.preheader ?? '')}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;margin:0 auto;border-collapse:collapse"><tr><td align="center" bgcolor="${kit.dark}" style="background:${kit.dark};padding:28px 24px;border-radius:${kit.radius}px ${kit.radius}px 0 0">${logoOrName(kit)}</td></tr>
<tr><td height="4" bgcolor="${kit.accent}" style="background:${kit.accent};height:4px;line-height:4px;font-size:0">&nbsp;</td></tr>
<tr><td bgcolor="#ffffff" style="background:#ffffff;padding:36px 36px 30px;font:16px/1.6 ${kit.font};color:#1a1a1a">
<h1 style="margin:0 0 16px;font:700 26px/1.2 Arial Narrow,Arial,Helvetica,sans-serif;letter-spacing:.5px;text-transform:uppercase;color:#111111">${o.heading}</h1>${o.body}</td></tr></table>`;
}

// Full-page layout for the pages a subscriber lands on from an email link.
export function brandedPage(kit: Kit, title: string, inner: string, status = 200, split = false): Response {
  const art = split && kit.art;
  const logo = kit.logo ? `<img src="${kit.logo}" alt="${esc(kit.name)}">` : `<span class="name">${esc(kit.name)}</span>`;
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(title)} | ${esc(kit.name)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Oswald:wght@500;700&family=Inter:wght@400;600&display=swap" rel="stylesheet">
<style>*{box-sizing:border-box}body{margin:0;background:${kit.dark};color:#fff;font:16px/1.6 Inter,Arial,sans-serif;min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:32px 18px}
.logo{margin-bottom:28px;text-align:center}.logo img{height:52px;width:auto;max-width:80vw}.name{font:700 26px Oswald,Arial,sans-serif;letter-spacing:3px;text-transform:uppercase;color:${kit.accent}}
.card{width:100%;max-width:480px;background:#1b1b1b;border-top:4px solid ${kit.accent};border-radius:${kit.radius}px;padding:36px 32px;text-align:center}
h1{font:700 30px/1.15 Oswald,Arial Narrow,Arial,sans-serif;letter-spacing:.5px;text-transform:uppercase;margin:0 0 12px}p{margin:0 0 14px;color:#d4d4d8}.muted{color:#9a9aa3;font-size:13px}
button,.btn{display:inline-block;background:${kit.accent};color:${kit.accentText};border:0;border-radius:${kit.radius}px;padding:14px 30px;font:700 15px Oswald,Arial,sans-serif;letter-spacing:1.5px;text-transform:uppercase;cursor:pointer;text-decoration:none;margin-top:8px}
button.ghost{background:transparent;color:#d4d4d8;border:1px solid #52525b}label{display:block;text-align:left;margin:10px 0;color:#e4e4e7}input[type=checkbox]{accent-color:${kit.accent};margin-right:8px}
.split{width:100%;max-width:1100px;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.05fr);gap:40px;align-items:center}
.art{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:min(78vh,720px)}
.art img{position:relative;z-index:1;max-height:min(78vh,720px);width:auto;max-width:100%;filter:drop-shadow(0 18px 40px rgba(0,0,0,.65))}
.glow{position:absolute;left:50%;top:52%;width:80%;aspect-ratio:1;transform:translate(-50%,-50%);background:radial-gradient(circle,${kit.accent}55 0%,${kit.accent}14 45%,transparent 70%);filter:blur(10px)}
.cap{position:relative;z-index:1;margin-top:10px;font:500 12px Oswald,Arial,sans-serif;letter-spacing:4px;text-transform:uppercase;color:${kit.accent}}
.side{display:flex;flex-direction:column;align-items:flex-start}.side .logo{text-align:left;margin-bottom:22px}
.card.wide{max-width:none;text-align:left;padding:40px 38px}.card.wide .tick{margin:0 0 18px}.card.wide h1{font-size:40px}
.lead{font-size:18px;color:#f4f4f5}.steps{list-style:none;margin:20px 0 6px;padding:0}.steps li{display:flex;gap:12px;align-items:flex-start;margin:10px 0;color:#d4d4d8}
.steps b{flex:none;width:26px;height:26px;border-radius:50%;border:1px solid ${kit.accent};color:${kit.accent};font:600 13px/24px Oswald,Arial;text-align:center}
@media(max-width:820px){body{padding:16px 14px}.split{grid-template-columns:1fr;gap:4px}.art{min-height:0}.art img{max-height:200px}.cap{margin-top:4px}.side .logo{margin-bottom:12px}.card.wide{padding:26px 22px}.card.wide .tick{width:48px;height:48px;margin-bottom:12px}.lead{font-size:16px}.steps{margin:14px 0 2px}.steps li{margin:7px 0}.side{align-items:center}.side .logo{text-align:center}.card.wide{text-align:center}.card.wide .tick{margin:0 auto 18px}.card.wide h1{font-size:32px}.steps{text-align:left}}
.tick{width:56px;height:56px;border-radius:50%;background:${kit.accent};color:${kit.accentText};display:flex;align-items:center;justify-content:center;margin:0 auto 18px}.tick svg{display:block}</style></head>
<body>${art ? `<div class="split"><aside class="art"><div class="glow"></div><img src="${kit.art}" alt="${esc(kit.artCaption || kit.name)}">${kit.artCaption ? `<span class="cap">${esc(kit.artCaption)}</span>` : ''}</aside><section class="side"><div class="logo">${logo}</div><main class="card wide">${inner}</main></section></div>` : `<div class="logo">${logo}</div><main class="card">${inner}</main>`}</body></html>`;
  return new Response(html, { status, headers: { 'content-type': 'text/html; charset=utf-8', 'x-robots-tag': 'noindex' } });
}
export const tick = '<div class="tick" aria-hidden="true"><svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></div>';
