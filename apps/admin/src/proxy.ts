import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/**
 * Per-request security headers for the admin app (ADR-0018). Runs before every route.
 *
 *  - Content-Security-Policy with a fresh nonce: no inline script or style without it.
 *    `strict-dynamic` lets Next's own scripts load; nothing from another origin is allowed.
 *  - `frame-ancestors 'none'`: the console can never be framed (clickjacking).
 *  - `Cache-Control: no-store`: staff pages are never cached by a browser or proxy.
 *
 * This is NOT the access control. The API authorises every request; the console layout
 * additionally asks the API who the caller is before rendering anything.
 */
export function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const isDev = process.env.NODE_ENV === "development";
  // `upgrade-insecure-requests` only when the console is actually served over https.
  const https = (process.env.ADMIN_PUBLIC_URL ?? "").startsWith("https://");

  const csp = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""}`,
    `style-src 'self' 'nonce-${nonce}'${isDev ? " 'unsafe-inline'" : ""}`,
    "img-src 'self' data:",
    "font-src 'self'",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(https ? ["upgrade-insecure-requests"] : []),
  ].join("; ");

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", csp);
  response.headers.set("Cache-Control", "no-store");
  return response;
}

// Everything except Next's static assets and the API rewrite.
export const config = { matcher: ["/((?!_next/static|_next/image|api/|favicon.ico|icon.svg).*)"] };
