import type { NextConfig } from "next";

import { panelHosts, parsePanelOrigins, PANELS } from "./src/config/panels";
import { contentSecurityPolicy } from "./src/config/security-headers";

/**
 * MAHAM_PANEL_ORIGINS (optional): each panel's own address. Read here at build time for the form
 * targets (the sign-in hands the session to a panel's address with a form post) and the hosts
 * Server Actions accept; a malformed value stops the build with the same message as the server.
 */
const panelOrigins = (() => {
  const parsed = parsePanelOrigins(process.env.MAHAM_PANEL_ORIGINS);
  if (parsed.problem !== undefined) {
    throw new Error(
      `MAHAM_PANEL_ORIGINS is not valid (${parsed.problem}). Expected welcome=https://…,admin=https://…,company=https://…,site=https://… or nothing.`,
    );
  }
  return parsed.origins;
})();

/** Security headers sent with every response. */
const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  {
    key: "Content-Security-Policy",
    value: contentSecurityPolicy(panelOrigins ? PANELS.map((panel) => panelOrigins[panel]) : []),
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
  experimental: {
    // Pages opened in the last 30 seconds open again at once, and a page loaded ahead on hover stays
    // ready for a minute. Saving anything (a Server Action) clears this, so nothing old is shown after it.
    staleTimes: { dynamic: 30, static: 60 },
    // The welcome address may reach Vercel through another host (Hostinger forwards maham.solutions).
    ...(panelOrigins ? { serverActions: { allowedOrigins: panelHosts(panelOrigins) } } : {}),
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  async redirects() {
    // Bookmarks from the old Admin portal (portal/, routes /[lng]/admin/...).
    const oldPaths = [
      { from: "admin/auth/login", to: "login" },
      // The old Company and Site portals' sign-in pages open the one sign-in.
      { from: "company/auth/login", to: "login" },
      { from: "site/auth/login", to: "login" },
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
