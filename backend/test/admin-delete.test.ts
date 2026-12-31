/*
 * Tests for which accounts the platform admin can delete from All accounts, and with which steps.
 * Run with: npm test. They need no database, Redis or network.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { adminRemovalPlan, needsCompany } from "../src/services/accountRemovalPlan";
import { UserType } from "../src/utils/enum";

test("each company account type runs that type's own delete steps", () => {
    assert.deepEqual(adminRemovalPlan(UserType.GUARD), { kind: "guard" });
    assert.deepEqual(adminRemovalPlan(UserType.SITE_MANAGEMENT), { kind: "site" });
    assert.deepEqual(adminRemovalPlan(UserType.SITE_SUPERVISOR), { kind: "site-supervisor" });
    assert.deepEqual(adminRemovalPlan(UserType.COMPANY_ROLE), { kind: "role" });
    assert.deepEqual(adminRemovalPlan(UserType.SUB_ADMIN), { kind: "role" });
});

test("the platform admin and company owners are never deleted here", () => {
    assert.deepEqual(adminRemovalPlan(UserType.ADMIN), { kind: "refuse", message: "user.cannot_delete_platform_admin" });
    assert.deepEqual(adminRemovalPlan(UserType.COMPANY), { kind: "refuse", message: "user.delete_company_from_companies" });
    assert.equal(adminRemovalPlan(7).kind, "refuse");
    assert.equal(adminRemovalPlan(Number.NaN).kind, "refuse");
});

test("employees, sites and site supervisors need their company; staff and sub admins do not", () => {
    assert.equal(needsCompany(adminRemovalPlan(UserType.GUARD)), true);
    assert.equal(needsCompany(adminRemovalPlan(UserType.SITE_MANAGEMENT)), true);
    assert.equal(needsCompany(adminRemovalPlan(UserType.SITE_SUPERVISOR)), true);
    assert.equal(needsCompany(adminRemovalPlan(UserType.COMPANY_ROLE)), false);
    assert.equal(needsCompany(adminRemovalPlan(UserType.SUB_ADMIN)), false);
});

test("every message the plan can refuse with exists in every language", async () => {
    const fs = await import("node:fs");
    const path = await import("node:path");
    const dir = path.join(__dirname, "../src/i18n/locales");
    const keys = ["user.cannot_delete_platform_admin", "user.delete_company_from_companies", "user.admin_account_deleted"];
    for (const lang of fs.readdirSync(dir)) {
        const all = JSON.parse(fs.readFileSync(path.join(dir, lang, "translation.json"), "utf8"));
        for (const key of keys) {
            const [group, name] = key.split(".");
            assert.equal(typeof all[group]?.[name], "string", `${lang} is missing ${key}`);
        }
    }
});
