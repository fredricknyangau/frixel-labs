import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { hosts } from "@/config/hosts";
import { legacyLearnerRedirect } from "@/lib/legacy-redirects";
import { SESSION_COOKIE } from "@/lib/session-cookie";

/**
 * Host-based routing (ADR-0016). Runs before every route.
 *
 * Internal folder layout (why this shape): the Academy's public pages live under the
 * internal prefix `/academy/*`; learner/auth pages live at `/learn`, `/login`, `/invite`.
 * Those internal paths are exactly the URLs of PATH mode, so the same files serve both
 * modes. In HOST mode this proxy REWRITES the Academy host's clean URLs to the internal
 * ones (`/paths/x` -> `/academy/paths/x`); learner/auth paths need no rewrite.
 *
 * Safety rules:
 *  - The Host header is only COMPARED to the configured hostnames (unknown host => main site).
 *  - Redirect targets are built from CONFIG (hosts.siteUrl / hosts.academyUrl), never from
 *    the request's Host, so a forged Host header cannot make us redirect elsewhere.
 *  - A request path can never change the target host (see `toTarget`).
 */

/** Paths that exist only on the company site. */
const MAIN_ONLY = ["/services", "/work", "/company", "/contact"];
/** Learner/auth paths: owned by the Academy, same path on its host. */
const ACADEMY_APP = ["/learn", "/login", "/invite"];

const under = (path: string, prefix: string) => path === prefix || path.startsWith(`${prefix}/`);
const underAny = (path: string, prefixes: string[]) => prefixes.some((p) => under(path, p));

/** origin + path, guaranteed to stay on that origin (collapses `//evil.example` style paths). */
function toTarget(origin: string, path: string, search: string): URL {
  const safePath = `/${path.replace(/^\/+/, "")}`;
  const url = new URL(`${origin}${safePath}${search}`);
  if (url.origin !== new URL(origin).origin) throw new Error("redirect target left the configured origin");
  return url;
}

const redirect = (origin: string, path: string, search: string) => NextResponse.redirect(toTarget(origin, path, search), 308);

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  // Static-looking files pass through untouched, except the per-host sitemap/robots.
  if (/\.[a-z0-9]+$/i.test(pathname) && pathname !== "/sitemap.xml" && pathname !== "/robots.txt") return NextResponse.next();

  if (hosts.mode === "host") {
    const host = hosts.hostOf(request.headers.get("host"));

    if (host === "site") {
      // Company site: anything that belongs to the Academy goes to the Academy host.
      if (under(pathname, "/academy")) return redirect(hosts.academyUrl, pathname.slice("/academy".length) || "/", search);
      if (underAny(pathname, ACADEMY_APP)) return redirect(hosts.academyUrl, pathname, search);
    } else {
      // Academy host: company-only pages go to the company site.
      if (underAny(pathname, MAIN_ONLY)) return redirect(hosts.siteUrl, pathname, search);
      // One canonical address per page: the internal /academy/... prefix is not public here.
      if (under(pathname, "/academy")) return redirect(hosts.academyUrl, pathname.slice("/academy".length) || "/", search);
      // Clean public URL -> internal route.
      if (hosts.isAcademyPublicPath(pathname)) {
        const url = request.nextUrl.clone();
        url.pathname = pathname === "/" ? "/academy" : `/academy${pathname}`;
        return NextResponse.rewrite(url);
      }
    }
  }

  // Session gate for the learner area (both modes, both hosts): no cookie => sign in first.
  // Optimistic only; the API authorises every request for real.
  if (under(pathname, "/learn") && !request.cookies.has(SESSION_COOKIE)) {
    const login = toTarget(hosts.academyUrl, "/login", "");
    login.searchParams.set("next", pathname + search);
    return NextResponse.redirect(login);
  }
  const legacy = legacyLearnerRedirect(pathname, search);
  if (legacy) return redirect(hosts.academyUrl, legacy.path, legacy.search);
  return NextResponse.next();
}

// Everything except Next internals and the API rewrite.
export const config = { matcher: ["/((?!_next/|api/).*)"] };
