import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";

const AUTH_ROUTES = ["/login", "/register"];

// Edge Runtime では node:async_hooks が使えないため、ここでは ALS を張らず
// `x-request-id` ヘッダの採番と下流への受け渡しだけを行う。
// Node ランタイムの Route Handler / Server Action 側で
// `withRequestContext()` がこのヘッダを読んで ALS に積む。
export default auth((req) => {
  const { pathname } = req.nextUrl;
  const isAuthenticated = !!req.auth;

  // ログイン済みで /login・/register にアクセスした場合は /dashboard へ
  if (isAuthenticated && AUTH_ROUTES.includes(pathname)) {
    return Response.redirect(new URL("/dashboard", req.url));
  }

  const incoming = req.headers.get("x-request-id");
  const requestId = incoming && incoming.length > 0 ? incoming : crypto.randomUUID();

  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const isDev = process.env.NODE_ENV !== "production";
  const scriptSrc = isDev
    ? `script-src 'self' 'unsafe-eval' 'unsafe-inline'`
    : `script-src 'nonce-${nonce}' 'strict-dynamic'`;
  const csp = [
    scriptSrc,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' blob: data: https:",
    "font-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    isDev ? "" : "upgrade-insecure-requests",
  ].filter(Boolean).join("; ");

  const requestHeaders = new Headers(req.headers);
  requestHeaders.set("x-request-id", requestId);
  requestHeaders.set("x-nonce", nonce);

  const res = NextResponse.next({ request: { headers: requestHeaders } });
  res.headers.set("x-request-id", requestId);
  res.headers.set("x-nonce", nonce);
  res.headers.set("Content-Security-Policy", csp);
  res.headers.set("X-Frame-Options", "DENY");
  res.headers.set("X-Content-Type-Options", "nosniff");
  res.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  return res;
});

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"],
};
