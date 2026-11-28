'use client';

import { useFormState } from 'react-dom';
import { createApiKey } from '@/app/actions';

export function ApiKeyForm({ brandId }: { brandId: string }) {
  const [state, action] = useFormState(createApiKey.bind(null, brandId), {} as { key?: string });
  return (
    <form action={action} className="stack">
      <input name="label" placeholder="Label (e.g. knightverge-website)" />
      <button>Create API key</button>
      {state.key && (
        <p className="ok">Copy this now, it won't be shown again:<br /><code>{state.key}</code></p>
      )}
    </form>
  );
}
