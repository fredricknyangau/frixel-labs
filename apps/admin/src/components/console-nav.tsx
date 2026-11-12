"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { NAV } from "@/config/nav";

export function ConsoleNav({ permissions }: { permissions: string[] }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Console" className="space-y-5">
      {NAV.map((group) => {
        const items = group.items.filter((item) => !item.permission || permissions.includes(item.permission));
        if (items.length === 0) return null;
        return (
          <div key={group.heading}>
            <p className="px-3 pb-1 text-xs font-medium uppercase tracking-wider text-text-secondary">{group.heading}</p>
            <ul>
              {items.map((item) => {
                const current = item.href !== null && (item.href === "/" ? pathname === "/" : pathname.startsWith(item.href));
                return (
                  <li key={item.label}>
                    {item.href === null ? (
                      <span className="flex min-h-10 items-center justify-between px-3 text-text-secondary">
                        {item.label}
                        <span className="font-mono text-xs">soon</span>
                      </span>
                    ) : (
                      <Link
                        href={item.href}
                        aria-current={current ? "page" : undefined}
                        className={`flex min-h-10 items-center rounded-md px-3 hover:bg-surface-2 ${current ? "bg-surface-2 text-accent" : ""}`}
                      >
                        {item.label}
                      </Link>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}
