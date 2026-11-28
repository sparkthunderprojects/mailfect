// Reads settings when the app runs, not when it is built. Next.js bakes any
// literal `process.env.NEXT_PUBLIC_X` into the bundle at build time, so a
// setting added after the build would be missed. A dynamic lookup is not
// replaced, which lets every setting be added once, as a runtime secret.
export function env(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing setting: ${name}`);
  return v;
}

export function optionalEnv(name: string): string | undefined {
  return process.env[name] || undefined;
}
