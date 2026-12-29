import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { OLD_PORTAL_PAGES, oldPortalTarget } from "../old-portal";

// The tests run from admin/ (vitest.config.ts).
const APP = join(process.cwd(), "src", "app", "[lng]");
const ID = "67c8a0000000000000000001";
const COMPANY_ID = "67c8a00000000000000000aa";

/** True when `path` (without the language, `:id` for a record) is a page of this portal. */
function isPage(path: string): boolean {
  const parts = path.split("?")[0]!.split("/").filter(Boolean);
  const roots = parts[0] === "company" || parts[0] === "site" ? [APP] : [join(APP, "(app)")];
  let dirs = roots;
  for (const part of parts) {
    const next: string[] = [];
    for (const dir of dirs) {
      if (!existsSync(dir)) continue;
      const entries = readdirSync(dir, { withFileTypes: true }).filter((entry) => entry.isDirectory());
      for (const entry of entries) {
        const dynamic = entry.name.startsWith("[") && !entry.name.startsWith("[...");
        if (part.startsWith(":") ? dynamic : entry.name === part) next.push(join(dir, entry.name));
      }
    }
    dirs = next;
  }
  return dirs.some((dir) => existsSync(join(dir, "page.tsx")));
}

describe("old portal sign-in pages", () => {
  it("open the one sign-in or forgot password for every panel, without the old token", () => {
    for (const panel of ["admin", "company", "site"]) {
      expect(oldPortalTarget(`/${panel}/auth/login`)).toBe("/login");
      expect(oldPortalTarget(`/${panel}/auth/login/`)).toBe("/login");
      expect(oldPortalTarget(`/${panel}/auth/forgot-password`)).toBe("/forgot-password");
      expect(oldPortalTarget(`/${panel}/auth/otp-verification`, "?token=abc")).toBe("/forgot-password");
      expect(oldPortalTarget(`/${panel}/auth/reset-password`, "?token=abc")).toBe("/forgot-password");
    }
    expect(oldPortalTarget("/company/auth/something")).toBeNull();
  });
});

describe("old portal pages", () => {
  it("open their new page", () => {
    expect(oldPortalTarget("/company/guard/list")).toBe("/company/employees");
    expect(oldPortalTarget("/company/visitor")).toBe("/company/visitors");
    expect(oldPortalTarget("/site/visitor")).toBe("/site/visitors");
    expect(oldPortalTarget("/site/settings")).toBe("/site/account");
    expect(oldPortalTarget("/admin/subadmin/list")).toBe("/sub-admins");
    expect(oldPortalTarget("/admin")).toBe("/dashboard");
    expect(oldPortalTarget("/company/policy")).toBe("/company/policies");
  });

  it("open the same record when the old address names one", () => {
    expect(oldPortalTarget("/company/guard/view", `?id=${ID}`)).toBe(`/company/employees/${ID}`);
    expect(oldPortalTarget("/company/guard/edit", `?id=${ID.toUpperCase()}`)).toBe(`/company/employees/${ID}/edit`);
    expect(oldPortalTarget("/company/payroll/salary-history", `?guardId=${ID}`)).toBe(`/company/payroll/history/${ID}`);
    expect(oldPortalTarget("/site/support-ticket/chat", `?id=${ID}`)).toBe(`/site/support/${ID}`);
    expect(oldPortalTarget("/admin/guard/view", `?id=${ID}&companyId=${COMPANY_ID}`)).toBe(`/companies/${COMPANY_ID}/employees/${ID}`);
    expect(oldPortalTarget("/admin/guard/view", `?companyId=${COMPANY_ID}`)).toBe(`/companies/${COMPANY_ID}`);
  });

  it("open the list when the record id is missing or is not an id", () => {
    expect(oldPortalTarget("/company/guard/view")).toBe("/company/employees");
    expect(oldPortalTarget("/company/guard/view", "?id=../../admin")).toBe("/company/employees");
    expect(oldPortalTarget("/company/site/view", "?id=<script>")).toBe("/company/sites");
  });

  it("keep the supervisor lists and fixed filters, and drop every other old query", () => {
    expect(oldPortalTarget("/company/attendance-approval", "?workforce=siteSupervisor")).toBe("/company/approvals?workforce=supervisor");
    expect(oldPortalTarget("/company/payroll/payslip", `?id=${ID}&userType=8`)).toBe(`/company/payroll/payslip/${ID}?workforce=supervisor`);
    expect(oldPortalTarget("/company/attendance-approval", "?page=3&next=https://evil.example")).toBe("/company/approvals");
    expect(oldPortalTarget("/company/incident-reports/guard")).toBe("/company/incidents?filed=employee");
    expect(oldPortalTarget("/company/news/assign")).toBe("/company/news?view=assigned");
  });

  it("leave every other address alone, including the new panels' own pages", () => {
    for (const path of ["/company/dashboard", "/company/employees", "/site/dashboard", "/site/visitors", "/dashboard", "/companies", "/", "/login"]) {
      expect(oldPortalTarget(path)).toBeNull();
    }
  });

  it("never take an address that is also a page of this portal, and always lead to a page", () => {
    for (const [panel, table] of Object.entries(OLD_PORTAL_PAGES)) {
      for (const [old, rule] of Object.entries(table)) {
        const oldPath = `/${panel}${old === "/" ? "" : old}`;
        expect(isPage(oldPath), `${oldPath} is a new page`).toBe(false);
        for (const target of [rule.to, ...(rule.record ?? [])]) {
          expect(isPage(target), `${oldPath} → ${target}`).toBe(true);
        }
      }
    }
  });
});
