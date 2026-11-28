import { redirect } from 'next/navigation';
import { sessionClient } from '@/lib/supabase';

async function login(form: FormData) {
  'use server';
  const { error } = await sessionClient().auth.signInWithPassword({
    email: String(form.get('email') ?? '').trim(),
    password: String(form.get('password') ?? ''),
  });
  if (error) redirect('/login?error=1');
  redirect('/');
}

export default function LoginPage({ searchParams }: { searchParams: { error?: string } }) {
  return (
    <main style={{ maxWidth: 380 }}>
      <h1>Mailfect</h1>
      <p className="muted">Sign in to manage your brands.</p>
      <form action={login} className="card stack">
        <input name="email" type="email" placeholder="Email" required autoComplete="email" />
        <input name="password" type="password" placeholder="Password" required autoComplete="current-password" />
        {searchParams.error && <span className="err">Email or password is incorrect.</span>}
        <button>Sign in</button>
      </form>
    </main>
  );
}
