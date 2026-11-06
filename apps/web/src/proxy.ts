import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/**
 * Optimistic gate for /learn/*: no session cookie => straight to /login.
 * This only avoids rendering for anonymous visitors. The REAL check is the API
 * (every page fetch is authorised server-side; a stale cookie gets a 401 there).
 */
export function proxy(request: NextRequest) {
  if (!request.cookies.has("frixel_session")) {
    const url = new URL("/login", request.url);
    url.searchParams.set("next", request.nextUrl.pathname + request.nextUrl.search);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = { matcher: "/learn/:path*" };
