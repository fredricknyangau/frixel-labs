import type { ReactNode } from "react";
import Link from "next/link";

export interface DetailPageTab {
  key: string;
  label: string;
  count?: number;
  active?: boolean;
  href?: string;
  onClick?: () => void;
}

export interface DetailPageProps {
  breadcrumbs?: Array<{ label: string; href?: string }>;
  eyebrow?: string;
  title: string;
  subtitle?: ReactNode;
  status?: ReactNode;
  actions?: ReactNode;
  tabs?: DetailPageTab[];
  activeTab?: string;
  children: ReactNode;
  dangerZone?: ReactNode;
  className?: string;
}

export function DetailPage({
  breadcrumbs,
  eyebrow,
  title,
  subtitle,
  status,
  actions,
  tabs,
  activeTab,
  children,
  dangerZone,
  className = "",
}: DetailPageProps) {
  return (
    <div className={`flex flex-col gap-6 max-w-6xl w-full mx-auto ${className}`}>
      {/* Header section */}
      <header className="flex flex-col gap-3">
        {breadcrumbs && breadcrumbs.length > 0 ? (
          <nav aria-label="Breadcrumbs" className="flex items-center gap-1.5 text-xs text-text-meta">
            {breadcrumbs.map((crumb, idx) => {
              const isLast = idx === breadcrumbs.length - 1;
              return (
                <span key={idx} className="flex items-center gap-1.5">
                  {crumb.href && !isLast ? (
                    <Link
                      href={crumb.href}
                      className="text-text-secondary hover:text-text-primary transition-colors"
                    >
                      {crumb.label}
                    </Link>
                  ) : (
                    <span className={isLast ? "text-text-primary font-medium" : ""}>
                      {crumb.label}
                    </span>
                  )}
                  {!isLast ? <span className="text-text-meta/60">›</span> : null}
                </span>
              );
            })}
          </nav>
        ) : null}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex flex-col gap-1">
            {eyebrow ? (
              <span className="font-mono text-[11px] tracking-[0.08em] uppercase text-text-meta">
                {eyebrow}
              </span>
            ) : null}
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="m-0 text-2xl font-semibold tracking-[-0.015em] text-text-primary">
                {title}
              </h1>
              {status}
            </div>
            {subtitle ? (
              <div className="text-xs text-text-secondary">{subtitle}</div>
            ) : null}
          </div>

          {actions ? (
            <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
              {actions}
            </div>
          ) : null}
        </div>
      </header>

      {/* Tabs */}
      {tabs && tabs.length > 0 ? (
        <nav
          aria-label="Detail page tabs"
          className="flex items-center gap-6 border-b border-border-card text-sm"
        >
          {tabs.map((tab) => {
            const isActive = tab.active ?? (activeTab !== undefined && activeTab === tab.key);
            const content = (
              <span className="flex items-center gap-2">
                <span>{tab.label}</span>
                {tab.count !== undefined ? (
                  <span
                    className={`font-mono text-xs px-1.5 py-0.2 rounded ${
                      isActive
                        ? "bg-accent text-black font-semibold"
                        : "bg-surface-1 text-text-secondary"
                    }`}
                  >
                    {tab.count}
                  </span>
                ) : null}
              </span>
            );

            const tabClasses = `pb-2.5 font-medium transition-colors border-b-2 -mb-px flex items-center ${
              isActive
                ? "border-accent text-text-primary"
                : "border-transparent text-text-secondary hover:text-text-primary"
            }`;

            if (tab.href) {
              return (
                <Link key={tab.key} href={tab.href} className={tabClasses}>
                  {content}
                </Link>
              );
            }

            return (
              <button
                key={tab.key}
                type="button"
                onClick={tab.onClick}
                className={tabClasses}
              >
                {content}
              </button>
            );
          })}
        </nav>
      ) : null}

      {/* Main Content */}
      <main className="flex flex-col gap-6">{children}</main>

      {/* Danger Zone */}
      {dangerZone ? (
        <section
          aria-labelledby="danger-zone-heading"
          className="card border border-[#43211E] bg-[#0F0A09]/40 rounded-[10px] p-5 sm:p-6 mt-4 flex flex-col gap-3"
        >
          <div className="flex flex-col gap-0.5">
            <h2
              id="danger-zone-heading"
              className="m-0 text-sm font-semibold text-[#FF9A92]"
            >
              Danger zone
            </h2>
            <p className="m-0 text-xs text-text-secondary">
              Destructive actions that revoke access, terminate sessions, or suspend accounts.
            </p>
          </div>
          <div className="pt-2">{dangerZone}</div>
        </section>
      ) : null}
    </div>
  );
}

