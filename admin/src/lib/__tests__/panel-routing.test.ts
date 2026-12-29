import { describe, expect, it } from "vitest";

import { parsePanelOrigins, panelHosts, type PanelOrigins } from "@/config/panels";

import { isNextForPanel, resolveAddress, resolvePanel } from "../panel-routing";

const origins: PanelOrigins = {
  welcome: "https://welcome.example.com",
  admin: "https://admin.example.com",
  company: "https://company.example.com",
  site: "https://site.example.com",
};

const at = (host: string, pathname: string, options: { search?: string; siteHeader?: string; origins?: PanelOrigins | null } = {}) =>
  resolvePanel({ host, pathname, search: options.search ?? "", siteHeader: options.siteHeader ?? null, origins: options.origins === undefined ? origins : options.origins });

describe("MAHAM_PANEL_ORIGINS", () => {
  it("reads four https addresses and allows plain http only on this machine", () => {
    expect(parsePanelOrigins(undefined)).toEqual({ origins: null });
    expect(parsePanelOrigins("  ")).toEqual({ origins: null });
    const value = Object.entries(origins)
      .map(([name, origin]) => `${name}=${origin}/`)
      .join(", ");
    expect(parsePanelOrigins(value)).toEqual({ origins });
    expect(parsePanelOrigins("welcome=http://welcome.localhost:3100,admin=http://admin.localhost:3100,company=http://company.localhost:3100,site=http://127.0.0.1:3100").origins?.site).toBe(
      "http://127.0.0.1:3100",
    );
  });

  it("names what is wrong", () => {
    expect(parsePanelOrigins("welcome=https://a.example.com").problem).toMatch(/admin, company, site missing/);
    expect(parsePanelOrigins("welcome=http://a.example.com,admin=https://b.example.com,company=https://c.example.com,site=https://d.example.com").problem).toMatch(/https/);
    expect(parsePanelOrigins("welcome=https://a.example.com/x,admin=https://b.example.com,company=https://c.example.com,site=https://d.example.com").problem).toMatch(/without a path/);
    expect(parsePanelOrigins("welcome=https://a.example.com,admin=https://a.example.com,company=https://c.example.com,site=https://d.example.com").problem).toMatch(/same address/);
    expect(parsePanelOrigins("shop=https://a.example.com").problem).toMatch(/not one of/);
    expect(parsePanelOrigins("welcome").problem).toMatch(/not name=/);
  });

  it("gives the hosts Server Actions accept", () => {
    expect(panelHosts(origins)).toEqual(["welcome.example.com", "admin.example.com", "company.example.com", "site.example.com"]);
    expect(panelHosts(null)).toEqual([]);
  });
});

describe("resolveAddress", () => {
  it("is single-host without origins or on an unknown host", () => {
    expect(resolveAddress("maham-admin.vercel.app", null, null)).toEqual({ mode: "single-host", panel: null });
    expect(resolveAddress("preview.vercel.app", null, origins)).toEqual({ mode: "single-host", panel: null });
  });

  it("knows each configured host and the X-Maham-Site header", () => {
    expect(resolveAddress("company.example.com", null, origins)).toEqual({ mode: "address", panel: "company" });
    expect(resolveAddress("ADMIN.example.com", null, origins)).toEqual({ mode: "address", panel: "admin" });
    expect(resolveAddress("anything.example.com", "welcome", origins)).toEqual({ mode: "address", panel: "welcome" });
    expect(resolveAddress("anything.example.com", "welcome", null).mode).toBe("single-host");
  });
});

describe("resolvePanel: single-host mode", () => {
  it("serves every panel by its path and keeps Admin paths", () => {
    for (const [path, panel] of [
      ["/en/dashboard", "admin"],
      ["/en/companies/1", "admin"],
      ["/en/company/dashboard", "company"],
      ["/ar/site/account", "site"],
      ["/en/login", "welcome"],
      ["/en/forgot-password", "welcome"],
    ] as const) {
      expect(at("maham-admin.vercel.app", path, { origins: null })).toMatchObject({ mode: "single-host", pagePanel: panel, route: { kind: "next" } });
    }
  });

  it("opens the one sign-in from the old portal's sign-in addresses", () => {
    for (const panel of ["company", "admin", "site"]) {
      expect(at("maham-admin.vercel.app", `/en/${panel}/auth/login`, { origins: null }).route).toEqual({ kind: "redirect", location: "/en/login" });
    }
    expect(at("maham-admin.vercel.app", "/ar/company/auth/login/", { origins: null }).route).toEqual({ kind: "redirect", location: "/ar/login" });
  });
});

describe("resolvePanel: the welcome address", () => {
  const welcome = (path: string, search = "") => at("welcome.example.com", path, { search }).route;

  it("has only the welcome page and forgot password", () => {
    expect(welcome("/en/login")).toEqual({ kind: "next" });
    expect(welcome("/ar/forgot-password")).toEqual({ kind: "next" });
    expect(welcome("/en", "?reason=signed-out")).toEqual({ kind: "redirect", location: "/en/login?reason=signed-out" });
  });

  it("sends a panel's page (an old bookmark) to that panel's address (C8a)", () => {
    expect(welcome("/en/dashboard")).toEqual({ kind: "redirect", location: "https://admin.example.com/en/dashboard" });
    expect(welcome("/en/company/dashboard", "?x=1")).toEqual({ kind: "redirect", location: "https://company.example.com/en/company/dashboard?x=1" });
    expect(welcome("/en/company/guard/list")).toEqual({ kind: "redirect", location: "https://company.example.com/en/company/employees" });
    expect(welcome("/ar/site/visitor")).toEqual({ kind: "redirect", location: "https://site.example.com/ar/site/visitors" });
  });

  it("shows the public pages itself", () => {
    expect(welcome("/en/privacy-policy")).toEqual({ kind: "next" });
    expect(welcome("/ar/visitor-pass/VS-261229-A1B2C3")).toEqual({ kind: "next" });
  });

  it("opens sign-in from the old sign-in addresses", () => {
    expect(welcome("/en/company/auth/login")).toEqual({ kind: "redirect", location: "/en/login" });
    expect(welcome("/en/admin/auth/login")).toEqual({ kind: "redirect", location: "/en/login" });
    expect(welcome("/en/site/auth/login")).toEqual({ kind: "redirect", location: "/en/login" });
  });

  it("is also the address that sends X-Maham-Site: welcome", () => {
    expect(at("maham.example.com", "/en", { siteHeader: "welcome" })).toMatchObject({ panel: "welcome", route: { kind: "redirect", location: "/en/login" } });
    expect(at("maham.example.com", "/en/dashboard", { siteHeader: "welcome" })).toMatchObject({ panel: "welcome", route: { kind: "redirect", location: "https://admin.example.com/en/dashboard" } });
  });
});

describe("resolvePanel: a panel's own address", () => {
  it("passes its own prefixed pages", () => {
    expect(at("company.example.com", "/en/company/dashboard").route).toEqual({ kind: "next" });
    expect(at("site.example.com", "/ar/site/account/password").route).toEqual({ kind: "next" });
    expect(at("admin.example.com", "/en/companies").route).toEqual({ kind: "next" });
  });

  it("sends bare paths to the panel's prefix", () => {
    expect(at("company.example.com", "/en").route).toEqual({ kind: "redirect", location: "/en/company/dashboard" });
    expect(at("company.example.com", "/en/dashboard", { search: "?x=1" }).route).toEqual({ kind: "redirect", location: "/en/company/dashboard?x=1" });
    expect(at("site.example.com", "/ar/account").route).toEqual({ kind: "redirect", location: "/ar/site/account" });
  });

  it("sends other panels' pages to their own address", () => {
    expect(at("admin.example.com", "/en/company/dashboard").route).toEqual({ kind: "redirect", location: "https://company.example.com/en/company/dashboard" });
    expect(at("company.example.com", "/en/site/dashboard").route).toEqual({ kind: "redirect", location: "https://site.example.com/en/site/dashboard" });
  });

  it("sends sign-in and forgot password to the welcome address", () => {
    expect(at("company.example.com", "/en/login", { search: "?reason=ended" }).route).toEqual({ kind: "redirect", location: "https://welcome.example.com/en/login?reason=ended" });
    expect(at("admin.example.com", "/ar/forgot-password").route).toEqual({ kind: "redirect", location: "https://welcome.example.com/ar/forgot-password" });
    expect(at("company.example.com", "/en/company/auth/login").route).toEqual({ kind: "redirect", location: "https://welcome.example.com/en/login" });
    expect(at("site.example.com", "/ar/site/auth/reset-password", { search: "?token=x" }).route).toEqual({ kind: "redirect", location: "https://welcome.example.com/ar/forgot-password" });
  });

  it("opens old portal pages as their new page, on the new page's address (C8a)", () => {
    expect(at("company.example.com", "/en/company/guard/list").route).toEqual({ kind: "redirect", location: "/en/company/employees" });
    expect(at("admin.example.com", "/en/company/visitor").route).toEqual({ kind: "redirect", location: "https://company.example.com/en/company/visitors" });
    expect(at("maham-admin.vercel.app", "/en/admin/subadmin/list", { origins: null }).route).toEqual({ kind: "redirect", location: "/en/sub-admins" });
  });

  it("shows the public pages on every address", () => {
    expect(at("company.example.com", "/en/terms-conditions").route).toEqual({ kind: "next" });
    expect(at("site.example.com", "/en/visitor-pass/VS-1").route).toEqual({ kind: "next" });
    expect(at("admin.example.com", "/ar/end-user-license").route).toEqual({ kind: "next" });
  });
});

describe("isNextForPanel", () => {
  it("matches a next page to its panel", () => {
    expect(isNextForPanel("/en/company/dashboard/all?view=sites", "company")).toBe(true);
    expect(isNextForPanel("/en/companies", "company")).toBe(false);
    expect(isNextForPanel("/en/companies", "admin")).toBe(true);
    expect(isNextForPanel(null, "admin")).toBe(false);
  });
});
