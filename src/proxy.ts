import { NextResponse, type NextRequest } from "next/server";

/**
 * Serves the admin from its own hostname without a second deployment.
 *
 * `admin.<domain>/orders` is rewritten to `/admin/orders`, and `/admin/*` keeps
 * working everywhere so links can be written one way. On the storefront's own hostname
 * the admin does not exist at all.
 */

function isAdminHost(host: string): boolean {
  return host.startsWith("admin.");
}

// A preview and a laptop have one hostname between them and no admin subdomain, so the
// panel has to be reachable at /admin there or it cannot be worked on at all.
//
// The production deployment answers on a *.vercel.app address too. That one is the
// shop, not a preview, so the panel stays hidden there like on the shop's own domain.
function isDevelopmentHost(host: string): boolean {
  if (host.startsWith("localhost") || host.startsWith("127.0.0.1") || host.startsWith("0.0.0.0")) {
    return true;
  }
  return host.endsWith(".vercel.app") && process.env.VERCEL_ENV !== "production";
}

/** The panel moves money and staff. Nothing else gets to draw it inside a frame and
 * trick someone into clicking Refund. */
function hardened(response: NextResponse): NextResponse {
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("Content-Security-Policy", "frame-ancestors 'none'");
  response.headers.set("Referrer-Policy", "same-origin");
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  return response;
}

/**
 * The shop's own pages. Lighter than the admin's, because the shop is meant to be
 * found and shared, but still: nobody frames it (a checkout button inside someone
 * else's page is how clickjacking takes a payment), forms only post back here or to
 * Paystack, and the browser features a clothes shop never needs are switched off.
 *
 * No script-src: Next inlines its bootstrap scripts, and a nonce-based policy would
 * make every page dynamic. The directives here cost nothing in caching.
 */
function storefront(response: NextResponse): NextResponse {
  response.headers.set(
    "Content-Security-Policy",
    [
      "frame-ancestors 'self'",
      "base-uri 'self'",
      "object-src 'none'",
      "form-action 'self' https://checkout.paystack.com",
    ].join("; "),
  );
  response.headers.set("X-Frame-Options", "SAMEORIGIN");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=(), usb=(), browsing-topics=()",
  );
  return response;
}

export function proxy(request: NextRequest) {
  const host = (request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? "")
    .split(":")[0]
    .toLowerCase();
  const { pathname } = request.nextUrl;

  if (isAdminHost(host)) {
    // Auth.js builds its callback URLs from the request, so rewriting /api/auth would
    // send the magic link's callback to a route that does not exist.
    if (
      pathname.startsWith("/api") ||
      pathname.startsWith("/admin") ||
      pathname.startsWith("/superuser")
    ) {
      return hardened(NextResponse.next());
    }

    const url = request.nextUrl.clone();
    url.pathname = pathname === "/" ? "/admin" : `/admin${pathname}`;
    return hardened(NextResponse.rewrite(url));
  }

  // The storefront's hostname. Orders, payouts and staff have no business answering
  // here, and a 404 says less than a redirect would.
  if (
    (pathname.startsWith("/admin") || pathname.startsWith("/superuser")) &&
    !isDevelopmentHost(host)
  ) {
    return NextResponse.rewrite(new URL("/not-found", request.url), { status: 404 });
  }

  if (pathname.startsWith("/admin") || pathname.startsWith("/superuser")) {
    return hardened(NextResponse.next());
  }

  return storefront(NextResponse.next());
}

export const config = {
  // Static assets and image optimisation never need any of this.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|logo/|.*\\.(?:png|jpg|jpeg|svg|webp)$).*)"],
};
