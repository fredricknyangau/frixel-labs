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

const nextConfig: NextConfig = {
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
