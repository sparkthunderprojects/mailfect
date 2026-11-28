'use client';
import { useFormStatus } from 'react-dom';

// Shows progress while a server action runs, so a click never looks like nothing happened.
export function SubmitButton({ children, pending = 'Saving…', className }: { children: React.ReactNode; pending?: string; className?: string }) {
  const { pending: busy } = useFormStatus();
  return <button className={className} disabled={busy}>{busy ? pending : children}</button>;
}
