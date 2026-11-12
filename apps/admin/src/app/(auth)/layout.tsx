export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main id="main" className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-6 px-4 py-10">
      <p className="font-mono text-sm tracking-wide text-text-secondary">FRIXEL ADMIN</p>
      {children}
    </main>
  );
}
