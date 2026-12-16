import type { NextConfig } from "next";

/**
 * Security headers sent with every response.
 * A full Content-Security-Policy (script-src with nonces) is a follow-up: a strict one
 * breaks `next dev`, so for now the policy only covers framing, plugins and form targets.
 */
const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  {
    key: "Content-Security-Policy",
    value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'",
  },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), serial=(), bluetooth=(), browsing-topics=()",
  },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
];

/** Languages of the old portal that the new one does not have yet: their bookmarks open in English. */
const OLD_ONLY_LANGUAGES = "hi|ne|ta|ur";
const LANGUAGES = "en|ar";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  // `next dev` would print every Server Action call with its arguments: passwords and codes too.
  logging: { serverFunctions: false },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  async redirects() {
    // Bookmarks from the old Admin portal (portal/, routes /[lng]/admin/...).
    const oldPaths = [
      { from: "admin/auth/login", to: "login" },
      { from: "admin/dashboard", to: "dashboard" },
      { from: "admin/company", to: "companies" },
      { from: "admin/package", to: "packages" },
      { from: "admin/employee-activation-requests", to: "delete-requests" },
      { from: "admin", to: "dashboard" },
    ];
    return [
      ...oldPaths.flatMap(({ from, to }) => [
        { source: `/:lng(${LANGUAGES})/${from}`, destination: `/:lng/${to}`, permanent: false },
        { source: `/:lng(${OLD_ONLY_LANGUAGES})/${from}`, destination: `/en/${to}`, permanent: false },
      ]),
      // "Activation requests" and "Account delete requests" were the same screen; it is one page now.
      { source: `/:lng(${LANGUAGES})/activation-requests`, destination: "/:lng/delete-requests", permanent: false },
    ];
  },
};

export default nextConfig;
