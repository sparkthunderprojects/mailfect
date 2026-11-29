'use client';
import { useState } from 'react';

// Renders the email HTML in a sandboxed iframe, switchable between desktop and phone widths.
export function EmailPreview({ html }: { html: string }) {
  const [mobile, setMobile] = useState(false);
  return (
    <div>
      <div className="flex gap-2 mb-2">
        <button type="button" className={mobile ? 'ghost' : ''} onClick={() => setMobile(false)}>Desktop</button>
        <button type="button" className={mobile ? '' : 'ghost'} onClick={() => setMobile(true)}>Mobile</button>
      </div>
      <iframe title="Email preview" sandbox="" srcDoc={html}
        style={{ width: mobile ? 375 : '100%', maxWidth: '100%', height: 420, border: '1px solid var(--border, #ddd)', borderRadius: 8, background: '#fff', display: 'block', margin: '0 auto' }} />
    </div>
  );
}
