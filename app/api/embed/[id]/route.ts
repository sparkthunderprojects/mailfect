import { admin } from '@/lib/supabase';
import { optionalEnv } from '@/lib/env';

// <script src=".../api/embed/FORM_ID" async> shows the form as a pop-up after the configured delay
// (or when the mouse leaves the page), once per visitor per day. Add data-mode="inline" and a
// <div data-mailfect-form> to place it in the page instead.
export async function GET(req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const db = admin();
  const { data: f } = await db.from('forms').select('id, slug, status, popup_delay_seconds, brands(slug)').eq('id', params.id).maybeSingle();
  const headers = { 'content-type': 'application/javascript; charset=utf-8', 'access-control-allow-origin': '*', 'cache-control': 'public, max-age=60' };
  if (!f || f.status !== 'active') return new Response('/* form unavailable */', { headers });
  const brand: any = Array.isArray(f.brands) ? f.brands[0] : f.brands;
  const base = (optionalEnv('NEXT_PUBLIC_APP_URL') ?? new URL(req.url).origin).replace(/\/$/, '');
  const src = `${base}/f/${brand.slug}/${f.slug}`;
  const js = `(function(){
var SRC=${JSON.stringify(src)},KEY='mailfect_seen_${f.id}',DELAY=${Math.max(0, f.popup_delay_seconds) * 1000};
var s=document.currentScript,mode=(s&&s.getAttribute('data-mode'))||'popup';
function inline(){var t=document.querySelector('[data-mailfect-form]');if(!t)return;var i=document.createElement('iframe');i.src=SRC;i.title='Sign up';i.style.cssText='width:100%;height:340px;border:0';t.appendChild(i);}
function pop(){
 try{if(localStorage.getItem(KEY)>Date.now())return;}catch(e){}
 var o=document.createElement('div');o.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,.5);z-index:2147483647;display:flex;align-items:center;justify-content:center';
 var i=document.createElement('iframe');i.src=SRC+'?popup=1';i.title='Sign up';i.style.cssText='width:min(460px,94vw);height:min(420px,90vh);border:0;border-radius:12px;background:#fff';
 o.appendChild(i);document.body.appendChild(o);
 function close(){if(o.parentNode)o.parentNode.removeChild(o);try{localStorage.setItem(KEY,Date.now()+86400000);}catch(e){}}
 o.addEventListener('click',function(e){if(e.target===o)close();});
 window.addEventListener('message',function(e){if(e.data==='mailfect:close')close();});
}
function start(){if(mode==='inline'){inline();return;}var done=false;function go(){if(done)return;done=true;pop();}setTimeout(go,DELAY);document.addEventListener('mouseleave',function(e){if(e.clientY<=0)go();});}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();`;
  return new Response(js, { headers });
}
