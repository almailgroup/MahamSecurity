import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { panelHosts, parsePanelOrigins } from "@/config/panels";
import { resolveAddress, resolvePanel, SITE_HEADER } from "@/lib/panel-routing";

// DEPLOY.md section 8 (moving maham.solutions): the value and the nginx block the owner copies.
const deploy = readFileSync(join(process.cwd(), "DEPLOY.md"), "utf8");
const section = deploy.slice(deploy.indexOf("## 8. Moving `maham.solutions`"));
const value = /```\n\s*(welcome=\S+)\n\s*```/.exec(section)?.[1] ?? "";
const welcomeBlock = section.slice(section.indexOf("location / {"), section.indexOf("location / {") + 1500);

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
    expect(welcomeBlock).toMatch(/proxy_set_header X-Maham-Site welcome;/);
    const vercel = /set \$vercel ([a-z0-9.-]+);/.exec(welcomeBlock)?.[1];
    expect(vercel).toMatch(/\.vercel\.app$/);
    expect(welcomeBlock).toContain(`proxy_set_header Host ${vercel};`);
    const origins = parsePanelOrigins(value).origins ?? null;
    expect(resolveAddress(vercel, "welcome", origins)).toEqual({ mode: "address", panel: "welcome" });
    // Without the header the same Vercel address stays the all-in-one test address.
    expect(resolveAddress(vercel, null, origins)).toEqual({ mode: "single-host", panel: null });
    expect(resolveAddress("company.maham.solutions", null, origins)).toEqual({ mode: "address", panel: "company" });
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

  it("keeps the backend on /api and /socket.io on the Hostinger server", () => {
    expect(section).toMatch(/location \/api\/ \{\n\s+proxy_pass http:\/\/127\.0\.0\.1:1002\/;/);
    expect(section).toMatch(/location \/socket\.io\/ \{\n\s+proxy_pass http:\/\/127\.0\.0\.1:1002;/);
  });
});
