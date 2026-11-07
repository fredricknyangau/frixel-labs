import type { NextConfig } from "next";

/**
 * ADR-0015: the browser only ever talks to THIS origin. `/api/v1/*` is proxied
 * to the NestJS API, so the session cookie is first-party and no CORS
 * configuration exists.
 *
 * API_INTERNAL_URL is the address of the API as seen from the web server
 * (never exposed to the browser). NOTE: rewrites are resolved at BUILD time,
 * so set it when running `next build`.
 */
const apiInternalUrl = process.env.API_INTERNAL_URL ?? "http://127.0.0.1:4000";

// NEXT_DIST_DIR lets a verification build live beside a running dev/prod server without overwriting its .next folder.
const nextConfig: NextConfig = {
  distDir: process.env.NEXT_DIST_DIR ?? ".next",
  // ADR-0016: src/proxy.ts redirects between the company host and the Academy host with
  // absolute URLs built from config. By default Next rewrites a redirect's Location to a
  // relative URL when it thinks the target is its own host, which sent
  // academy.<host> -> <host> redirects in circles. This flag sends them exactly as written.
  skipProxyUrlNormalize: true,
  async rewrites() {
    return [
      {
        source: "/api/v1/:path*",
        destination: `${apiInternalUrl}/api/v1/:path*`,
      },
    ];
  },
};

export default nextConfig;
