'use client';
import { useEffect, useState } from 'react';

// A datetime-local input that also posts the browser's timezone offset, so the server can
// turn "9:00 on Friday, my time" into the correct UTC instant.
export function LocalTimeField({ name, defaultIso }: { name: string; defaultIso?: string | null }) {
  const [v, setV] = useState('');
  const [off, setOff] = useState(0);
  useEffect(() => {
    setOff(new Date().getTimezoneOffset());
    if (defaultIso) { const d = new Date(defaultIso); setV(new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16)); }
  }, [defaultIso]);
  return (<>
    <input type="datetime-local" name={name} value={v} onChange={(e) => setV(e.target.value)} />
    <input type="hidden" name="tz_offset" value={off} />
  </>);
}
