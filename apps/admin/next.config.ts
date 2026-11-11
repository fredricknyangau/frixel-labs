import type { NextConfig } from "next";

/**
 * ADR-0015 / ADR-0018: the browser only ever talks to THIS origin; `/api/v1/*` is proxied to the
 * NestJS API, so the staff session cookie is first-party and host-only (no CORS configuration).
 *
 * API_INTERNAL_URL is the API's address as seen from this server (never sent to the browser).
 * Rewrites are resolved at BUILD time: set it when running `next build`.
 *
 * Per-request headers (CSP with a nonce, no-store) are set in src/proxy.ts. The static ones live here.
 */
const apiInternalUrl = process.env.API_INTERNAL_URL ?? "http://127.0.0.1:4000";

const nextConfig: NextConfig = {
  distDir: process.env.NEXT_DIST_DIR ?? ".next",
  poweredByHeader: false,
  async redirects() {
    return [
      { source: "/access-requests", destination: "/academy/requests", permanent: true },
      { source: "/invites", destination: "/academy/invites", permanent: true },
      { source: "/learners", destination: "/academy/learners", permanent: true },
      { source: "/learners/:id", destination: "/academy/learners/:id", permanent: true },
      { source: "/submissions", destination: "/academy/submissions", permanent: true },
      { source: "/sessions", destination: "/settings", permanent: true },
    ];
  },
  async rewrites() {
    return [{ source: "/api/v1/:path*", destination: `${apiInternalUrl}/api/v1/:path*` }];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
        ],
      },
    ];
  },
};

export default nextConfig;
