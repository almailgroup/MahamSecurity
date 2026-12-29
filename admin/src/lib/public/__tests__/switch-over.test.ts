import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { panelHosts, parsePanelOrigins } from "@/config/panels";
import { resolveAddress, resolvePanel, SITE_HEADER } from "@/lib/panel-routing";

// DEPLOY.md section 8 (moving maham.solutions): the value the owner copies, and the nginx block
// that backend/deploy/switch-to-new-portal.sh writes on the Hostinger server.
const deploy = readFileSync(join(process.cwd(), "DEPLOY.md"), "utf8");
const section = deploy.slice(deploy.indexOf("## 8. Moving `maham.solutions`"));
const value = /```\n\s*(welcome=\S+)\n\s*```/.exec(section)?.[1] ?? "";
const script = readFileSync(join(process.cwd(), "..", "backend", "deploy", "switch-to-new-portal.sh"), "utf8");
const portal = /^MAHAM_PORTAL=([a-z0-9.-]+)$/m.exec(script)?.[1] ?? "";
const welcomeBlock = script.slice(script.indexOf('new = f"""location / {{'), script.indexOf('}}"""') + 5).replaceAll("{portal}", portal);

describe("DEPLOY.md: switching maham.solutions to the new portal", () => {
  it("gives a MAHAM_PANEL_ORIGINS value the app accepts, with the four real addresses", () => {
    const parsed = parsePanelOrigins(value);
    expect(parsed.problem).toBeUndefined();
    expect(parsed.origins).toEqual({
      welcome: "https://maham.solutions",
      admin: "https://admin.maham.solutions",
      company: "https://company.maham.solutions",
      site: "https://site.maham.solutions",
    });
    // Server Actions are accepted from each address.
    expect(panelHosts(parsed.origins ?? null)).toEqual(["maham.solutions", "admin.maham.solutions", "company.maham.solutions", "site.maham.solutions"]);
  });

  it("has nginx send the welcome header and the Vercel host, which the app reads as the welcome address", () => {
    expect(SITE_HEADER).toBe("x-maham-site");
    expect(portal).toMatch(/\.vercel\.app$/);
    expect(welcomeBlock).toMatch(/proxy_set_header X-Maham-Site welcome;/);
    // The Hostinger server adds Referrer-Policy same-origin to every page; with it, the browser sends
    // Origin: null when the welcome sign-in posts its pass to a panel, and /api/session/accept refuses
    // it. An add_header in this block stops the server's own headers being added to the portal's pages.
    const referrerLine = 'add_header Referrer-Policy "strict-origin-when-cross-origin" always;';
    expect(welcomeBlock).toContain(referrerLine);
    // The fix for a file switched before this line existed adds the same line.
    expect(script.slice(script.indexOf("maham_fix_headers() {"), script.indexOf("maham_switch() {"))).toContain(`'${referrerLine}'`);
    expect(welcomeBlock).toContain(`set $maham_portal ${portal};`);
    expect(welcomeBlock).toContain("proxy_pass https://$maham_portal;");
    expect(welcomeBlock).toContain(`proxy_set_header Host ${portal};`);
    expect(welcomeBlock).toContain(`proxy_redirect https://${portal}/ https://maham.solutions/;`);
    const origins = parsePanelOrigins(value).origins ?? null;
    expect(resolveAddress(portal, "welcome", origins)).toEqual({ mode: "address", panel: "welcome" });
    // Without the header the same Vercel address stays the all-in-one test address.
    expect(resolveAddress(portal, null, origins)).toEqual({ mode: "single-host", panel: null });
    expect(resolveAddress("company.maham.solutions", null, origins)).toEqual({ mode: "address", panel: "company" });
  });

  it("checks before switching that the setting is live: a company page on the welcome address goes to its own address", () => {
    expect(script).toContain(`-H 'X-Maham-Site: welcome' "https://$MAHAM_PORTAL/en/company/dashboard"`);
    expect(script).toContain("https://company.maham.solutions/*) ;;");
    const origins = parsePanelOrigins(value).origins ?? null;
    expect(resolvePanel({ host: portal, pathname: "/en/company/dashboard", search: "", siteHeader: "welcome", origins }).route).toEqual({
      kind: "redirect",
      location: "https://company.maham.solutions/en/company/dashboard",
    });
    // Before the setting, the same request stays on the Vercel address, so the script stops.
    const before = resolvePanel({ host: portal, pathname: "/en/company/dashboard", search: "", siteHeader: "welcome", origins: null }).route;
    expect(before.kind === "redirect" ? before.location : "").not.toMatch(/^https:\/\/company\.maham\.solutions\//);
  });

  it("serves the public pages on maham.solutions and sends panel pages to their own address", () => {
    const origins = parsePanelOrigins(value).origins ?? null;
    const on = (pathname: string, search = "") => resolvePanel({ host: "maham-admin.vercel.app", pathname, search, siteHeader: "welcome", origins }).route;
    expect(on("/en/privacy-policy")).toEqual({ kind: "next" });
    expect(on("/ar/visitor-pass/VS-261229-A1B2C3")).toEqual({ kind: "next" });
    expect(on("/en/login")).toEqual({ kind: "next" });
    expect(on("/en/dashboard")).toEqual({ kind: "redirect", location: "https://admin.maham.solutions/en/dashboard" });
    expect(on("/ar/company/dashboard")).toEqual({ kind: "redirect", location: "https://company.maham.solutions/ar/company/dashboard" });
    // The old portal's links in emails and bookmarks.
    expect(on("/en/site/auth/login")).toEqual({ kind: "redirect", location: "/en/login" });
  });

  it("replaces only the old portal's block: /api, /socket.io and /uploads stay on the Maham server", () => {
    expect(script).toContain('if "127.0.0.1:1000" not in old:');
    expect(welcomeBlock).not.toMatch(/1002/);
    expect(section).toContain("replaces only the `location /` block");
    // The old guide's hand-written /api block stripped /api, which the server needs (app.use("/api")).
    expect(section).not.toMatch(/location \/api\/ \{/);
  });
});
