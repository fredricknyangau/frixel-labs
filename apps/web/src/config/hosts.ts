/**
 * SINGLE SOURCE for where the company site and the Academy live (ADR-0016).
 * Nothing else in the codebase may hard-code a host or an `/academy` URL: use
 * `siteHref()` and `academyHref()`.
 *
 * Two modes:
 *  - HOST mode: NEXT_PUBLIC_ACADEMY_URL is set (e.g. https://academy.frixellabs.com).
 *    The Academy has clean URLs on its own host: `/`, `/paths/x`, the learner app, ...
 *  - PATH mode: it is unset (production default). The Academy is served at
 *    `/academy/*` on the main host; learner routes keep their paths; no host redirects.
 *
 * In `next dev` an unset NEXT_PUBLIC_ACADEMY_URL defaults to http://academy.localhost:3000,
 * so local development exercises host mode.
 *
 * NEXT_PUBLIC_* values are inlined at BUILD time: change them => rebuild.
 * This file is imported by server components, client components and the proxy,
 * so it must stay free of Node/Next imports.
 */
export type HostName = "site" | "academy";

export interface Hosts {
  mode: "host" | "path";
  /** Origin without a trailing slash, e.g. https://frixellabs.com */
  siteUrl: string;
  /** Origin of the Academy (HOST mode) or of the main site (PATH mode). */
  academyUrl: string;
  /** Origin of Frixel Admin, when configured (defaults to admin.localhost:3001 in dev). */
  adminUrl: string | undefined;
  siteHostname: string;
  /** Undefined in PATH mode. */
  academyHostname: string | undefined;
  siteHref(path: string): string;
  academyHref(path: string): string;
  /** Absolute Admin URL when configured, or undefined when NEXT_PUBLIC_ADMIN_URL is unset outside dev. */
  adminHref(path: string): string | undefined;
  /** Which configured host does this Host header belong to? Unknown hosts => "site". */
  hostOf(hostHeader: string | null | undefined): HostName;
  /** The Academy's clean public paths (served at /academy/* internally). */
  isAcademyPublicPath(path: string): boolean;
}

const DEV_SITE = "http://localhost:3000";
const DEV_ACADEMY = "http://academy.localhost:3000";
const DEV_ADMIN = "http://admin.localhost:3001";

/** Absolute http(s) origin or throw. Path, query and hash are rejected so they cannot leak into links. */
function parseOrigin(name: string, value: string): URL {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`${name} must be an absolute http(s) URL (got an unparseable value)`);
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new Error(`${name} must use http: or https:`);
  if ((url.pathname !== "/" && url.pathname !== "") || url.search || url.hash) throw new Error(`${name} must be an origin only (no path, query or hash)`);
  return url;
}

/** Paths the Academy owns publicly. Everything else (learn, login, invite) already has its final path. */
const PUBLIC_PREFIXES = ["/paths", "/courses", "/request-access", "/privacy", "/outcomes", "/p", "/sitemap.xml", "/robots.txt"];
export function isAcademyPublic(path: string): boolean {
  const p = path.split(/[?#]/)[0] ?? "/";
  return p === "/" || PUBLIC_PREFIXES.some((x) => p === x || p.startsWith(`${x}/`));
}

export function createHosts(env: { site?: string; academy?: string; admin?: string; nodeEnv?: string }): Hosts {
  const site = parseOrigin("NEXT_PUBLIC_SITE_URL", env.site || DEV_SITE);
  const academyRaw = env.academy || (env.nodeEnv === "development" ? DEV_ACADEMY : "");
  const academy = academyRaw ? parseOrigin("NEXT_PUBLIC_ACADEMY_URL", academyRaw) : undefined;
  const adminRaw = env.admin || (env.nodeEnv === "development" ? DEV_ADMIN : "");
  const admin = adminRaw ? parseOrigin("NEXT_PUBLIC_ADMIN_URL", adminRaw) : undefined;
  const siteUrl = site.origin;
  const academyUrl = academy ? academy.origin : siteUrl;
  const adminUrl = admin?.origin;
  if (academy && academy.hostname === site.hostname) throw new Error("NEXT_PUBLIC_ACADEMY_URL must use a different hostname from NEXT_PUBLIC_SITE_URL");

  const norm = (path: string) => (path.startsWith("/") ? path : `/${path}`);
  return {
    mode: academy ? "host" : "path",
    siteUrl,
    academyUrl,
    adminUrl,
    siteHostname: site.hostname,
    academyHostname: academy?.hostname,
    siteHref: (path) => (academy ? `${siteUrl}${norm(path)}` : norm(path)),
    academyHref: (path) => {
      const p = norm(path);
      if (academy) return `${academyUrl}${p}`;
      // PATH mode: public pages live under /academy; learner routes keep their own paths.
      if (isAcademyPublic(p)) return p === "/" ? "/academy" : p.startsWith("/?") || p.startsWith("/#") ? `/academy${p.slice(1)}` : `/academy${p}`;
      return p;
    },
    adminHref: (path) => (adminUrl ? `${adminUrl}${norm(path)}` : undefined),
    hostOf: (header) => {
      const hostname = (header ?? "").split(":")[0]?.trim().toLowerCase();
      return academy && hostname === academy.hostname ? "academy" : "site";
    },
    isAcademyPublicPath: isAcademyPublic,
  };
}

// Literal `process.env.NEXT_PUBLIC_*` reads so Next can inline them at build time.
export const hosts: Hosts = createHosts({
  site: process.env.NEXT_PUBLIC_SITE_URL,
  academy: process.env.NEXT_PUBLIC_ACADEMY_URL,
  admin: process.env.NEXT_PUBLIC_ADMIN_URL,
  nodeEnv: process.env.NODE_ENV,
});

export const { siteUrl, academyUrl, adminUrl, siteHref, academyHref, adminHref } = hosts;
