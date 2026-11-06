import Link from "next/link";
import { Logo } from "@/components/home/_primitives";

const columns = [
  {
    title: "Company",
    links: [
      { label: "Services", href: "#services" },
      { label: "How we build", href: "#process" },
      { label: "Academy", href: "#academy" },
      { label: "Contact", href: "/contact" },
    ],
  },
  {
    title: "Elsewhere",
    links: [
      { label: "GitHub", href: "https://github.com/fredricknyangau" },
      { label: "LinkedIn", href: "https://linkedin.com/in/fredricknyangau" },
      { label: "Dev.to", href: "https://dev.to/fredricknyangau" },
    ],
  },
];

export function Footer() {
  return (
    <footer className="border-t border-border/60">
      <div className="mx-auto grid max-w-[1200px] gap-12 border-x border-border/60 px-6 py-16 md:grid-cols-12 md:px-10">
        <div className="md:col-span-6">
          <Logo />
          <p className="mt-5 max-w-sm text-[14px] leading-relaxed text-text-secondary">
            Build exceptional software while developing exceptional engineers.
          </p>
        </div>
        {columns.map((col) => (
          <div key={col.title} className="md:col-span-3">
            <p className="eyebrow mb-4">{col.title}</p>
            <ul className="space-y-2.5">
              {col.links.map((l) => (
                <li key={l.label}>
                  <Link href={l.href} className="text-[14px] text-text-secondary transition-colors hover:text-text-primary">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="mx-auto flex max-w-[1200px] flex-col justify-between gap-2 border-x border-t border-border/60 px-6 py-5 font-mono text-[11px] text-text-secondary/60 sm:flex-row md:px-10">
        <span>© {new Date().getFullYear()} Frixel Labs</span>
        <span>Nairobi, Kenya · UTC+3</span>
      </div>
    </footer>
  );
}
