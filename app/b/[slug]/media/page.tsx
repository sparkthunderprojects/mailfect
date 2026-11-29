import { notFound } from 'next/navigation';
import { sessionClient } from '@/lib/supabase';
import { deleteMedia } from '@/app/builder-actions';
import { MediaUploader } from '@/components/media-uploader';
import { SubmitButton } from '@/components/submit-button';

export default async function MediaPage({ params }: { params: { slug: string } }) {
  const db = sessionClient();
  const { data: brand } = await db.from('brands').select('id').eq('slug', params.slug).maybeSingle();
  if (!brand) notFound();
  const { data: media } = await db.from('media_assets').select('id, name, url, size_bytes').eq('brand_id', brand.id).order('created_at', { ascending: false });
  return (
    <>
      <h1>Media library</h1>
      <p className="muted">Images you upload here can be used in the email builder and your brand kit. PNG, JPG, GIF or WebP, up to 5 MB.</p>
      <div className="card"><MediaUploader brandId={brand.id} /></div>
      <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(180px,1fr))', marginTop: 16 }}>
        {(media ?? []).map((m) => (
          <div key={m.id} className="card">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={m.url} alt={m.name} style={{ width: '100%', height: 120, objectFit: 'cover', borderRadius: 6 }} />
            <div className="small" style={{ margin: '6px 0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{m.name}</div>
            <input readOnly value={m.url} onFocus={(e) => e.currentTarget.select()} style={{ fontSize: 11 }} />
            <form action={deleteMedia.bind(null, brand.id, params.slug, m.id)} style={{ marginTop: 6 }}><SubmitButton className="ghost" pending="Deleting…">Delete</SubmitButton></form>
          </div>
        ))}
      </div>
      {!media?.length && <p className="muted">No images yet.</p>}
    </>
  );
}
