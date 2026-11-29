import { admin } from './supabase';

export type Kit = { name: string; logo: string; accent: string; accentText: string; dark: string; font: string; radius: number };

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
export function brandedPage(kit: Kit, title: string, inner: string, status = 200): Response {
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(title)} | ${esc(kit.name)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Oswald:wght@500;700&family=Inter:wght@400;600&display=swap" rel="stylesheet">
<style>*{box-sizing:border-box}body{margin:0;background:${kit.dark};color:#fff;font:16px/1.6 Inter,Arial,sans-serif;min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:32px 18px}
.logo{margin-bottom:28px;text-align:center}.logo img{height:52px;width:auto;max-width:80vw}.name{font:700 26px Oswald,Arial,sans-serif;letter-spacing:3px;text-transform:uppercase;color:${kit.accent}}
.card{width:100%;max-width:480px;background:#1b1b1b;border-top:4px solid ${kit.accent};border-radius:${kit.radius}px;padding:36px 32px;text-align:center}
h1{font:700 30px/1.15 Oswald,Arial Narrow,Arial,sans-serif;letter-spacing:.5px;text-transform:uppercase;margin:0 0 12px}p{margin:0 0 14px;color:#d4d4d8}.muted{color:#9a9aa3;font-size:13px}
button,.btn{display:inline-block;background:${kit.accent};color:${kit.accentText};border:0;border-radius:${kit.radius}px;padding:14px 30px;font:700 15px Oswald,Arial,sans-serif;letter-spacing:1.5px;text-transform:uppercase;cursor:pointer;text-decoration:none;margin-top:8px}
button.ghost{background:transparent;color:#d4d4d8;border:1px solid #52525b}label{display:block;text-align:left;margin:10px 0;color:#e4e4e7}input[type=checkbox]{accent-color:${kit.accent};margin-right:8px}
.tick{width:56px;height:56px;border-radius:50%;background:${kit.accent};color:${kit.accentText};font:700 30px/56px Arial;margin:0 auto 18px}</style></head>
<body><div class="logo">${kit.logo ? `<img src="${kit.logo}" alt="${esc(kit.name)}">` : `<span class="name">${esc(kit.name)}</span>`}</div><main class="card">${inner}</main></body></html>`;
  return new Response(html, { status, headers: { 'content-type': 'text/html; charset=utf-8', 'x-robots-tag': 'noindex' } });
}
export const tick = '<div class="tick" aria-hidden="true">✓</div>';
