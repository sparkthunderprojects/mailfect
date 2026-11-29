import QRCode from 'qrcode';
import { optionalEnv } from '@/lib/env';

// QR code (SVG) for a link on this app, e.g. a sign-up form or landing page.
export async function GET(req: Request) {
  const u = new URL(req.url).searchParams.get('u') ?? '';
  const base = (optionalEnv('NEXT_PUBLIC_APP_URL') ?? new URL(req.url).origin).replace(/\/$/, '');
  if (!u.startsWith(base + '/')) return new Response('Only links on this site can be turned into QR codes.', { status: 400 });
  const svg = await QRCode.toString(u, { type: 'svg', margin: 1, width: 256 });
  return new Response(svg, { headers: { 'content-type': 'image/svg+xml', 'cache-control': 'public, max-age=86400' } });
}
