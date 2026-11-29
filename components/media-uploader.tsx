'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { uploadMedia } from '@/app/builder-actions';

export function MediaUploader({ brandId }: { brandId: string }) {
  const router = useRouter();
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const go = async (file?: File) => {
    if (!file) return;
    setBusy(true); setMsg('');
    const fd = new FormData(); fd.set('file', file);
    const r = await uploadMedia(brandId, fd);
    setBusy(false);
    setMsg(r.ok ? 'Uploaded.' : r.error ?? 'Upload failed');
    if (r.ok) router.refresh();
  };
  return (<label className="muted">{busy ? 'Uploading…' : 'Upload an image'}<input type="file" accept="image/png,image/jpeg,image/gif,image/webp" onChange={(e) => go(e.target.files?.[0])} />{msg && <span className={msg === 'Uploaded.' ? 'ok' : 'err'}> {msg}</span>}</label>);
}
