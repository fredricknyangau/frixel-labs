import Image from "next/image";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main id="main" className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-6 px-4 py-12 admin-fade-in">
      <div className="flex items-center gap-2.5">
        <Image src="/icon.svg" alt="" width={28} height={28} className="size-7 rounded-md bg-black" />
        <p className="m-0 font-mono text-xs uppercase tracking-[0.12em] text-text-secondary">Frixel Admin</p>
      </div>
      <div className="space-y-5 rounded-[var(--radius-card)] border border-border-card bg-surface-0 p-6 sm:p-7">
        {children}
      </div>
    </main>
  );
}
