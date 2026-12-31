import { describe, expect, it } from "vitest";

import { getDictionary } from "@/i18n/dictionaries";
import { createTranslator } from "@/i18n/translate";

import {
  deleteKind,
  AccountType,
  accountQuery,
  companyPath,
  isFiltered,
  openTarget,
  readAccountFilters,
  shownName,
  toAccountRow,
  toAccountRows,
  TYPE_FILTERS,
  typeFilters,
  typeWord,
  type AccountRow,
} from "../accounts";
import { accountsCsv, buildCsv, csvCell, csvDateTime, csvFileName, EXPORT_MAX_ROWS } from "../csv";

const id = (n: number) => `65f1c0de${n.toString(16).padStart(16, "0")}`;
const COMPANY = "66c000000000000000000001";
const ME = id(1);

/** A row as GET /user/all-accounts sends it. */
const raw = (fields: Record<string, unknown> = {}) => ({
  _id: id(9),
  name: "Ravi Kumar Nair",
  email: "ravi@company1.example",
  mobile: "+965 61100000",
  profileImage: "",
  userType: 5,
  isActive: 1,
  lastLogin: "2026-12-08T19:15:00.000Z",
  createdAt: "2026-01-02T08:00:00.000Z",
  role: null,
  company: { _id: COMPANY, name: "Al Noor Security Services" },
  ...fields,
});

const row = (fields: Partial<AccountRow> = {}): AccountRow => ({ ...toAccountRow(raw())!, ...fields });

describe("all accounts: rows from the backend", () => {
  it("maps a full row", () => {
    expect(toAccountRow(raw({ role: { _id: id(3), roleName: " Night patrol " } }))).toEqual({
      id: id(9),
      name: "Ravi Kumar Nair",
      email: "ravi@company1.example",
      mobile: "+965 61100000",
      photo: "",
      userType: 5,
      active: true,
      lastLogin: "2026-12-08T19:15:00.000Z",
      createdAt: "2026-01-02T08:00:00.000Z",
      role: "Night patrol",
      company: { id: COMPANY, name: "Al Noor Security Services" },
    });
  });

  it("reads isActive 1 as active and anything else as inactive", () => {
    expect(toAccountRow(raw({ isActive: 1 }))?.active).toBe(true);
    for (const value of [2, 0, null, undefined, "1x"]) expect(toAccountRow(raw({ isActive: value }))?.active).toBe(false);
    expect(toAccountRow(raw({ isActive: "1" }))?.active).toBe(true);
  });

  it("keeps a missing role, company and last sign-in empty", () => {
    const mapped = toAccountRow(raw({ role: null, company: null, lastLogin: null, createdAt: undefined }))!;
    expect(mapped.role).toBe("");
    expect(mapped.company).toBeNull();
    expect(mapped.lastLogin).toBeNull();
    expect(mapped.createdAt).toBeNull();
    // A role made without a name (add-sub-admin without a role) has no roleName.
    expect(toAccountRow(raw({ role: { _id: id(3) } }))?.role).toBe("");
    expect(toAccountRow(raw({ lastLogin: "not a date" }))?.lastLogin).toBeNull();
    expect(toAccountRow(raw({ company: { _id: COMPANY, name: null } }))?.company).toEqual({ id: COMPANY, name: "" });
    expect(toAccountRow(raw({ company: { _id: "nope", name: "X" } }))?.company).toBeNull();
  });

  it("never gives the admin or a sub admin a company (the backend sends the creating admin for sub admins)", () => {
    const owner = { _id: ME, name: "Fahad Al-Mutairi" };
    expect(toAccountRow(raw({ userType: 2, company: owner }))?.company).toBeNull();
    expect(toAccountRow(raw({ userType: 1, company: owner }))?.company).toBeNull();
    for (const userType of [3, 4, 5, 6, 8]) expect(toAccountRow(raw({ userType }))?.company?.id).toBe(COMPANY);
  });

  it("drops rows without a valid id and reads only lists", () => {
    expect(toAccountRows([raw(), raw({ _id: "x" }), null, "row", raw({ _id: id(10) })]).map((entry) => entry.id)).toEqual([id(9), id(10)]);
    expect(toAccountRows({})).toEqual([]);
    expect(toAccountRows(null)).toEqual([]);
  });

  it("names every account type and falls back for unknown ones", () => {
    expect([1, 2, 3, 4, 5, 6, 8].map(typeWord)).toEqual([
      "admin",
      "subAdmin",
      "companyOwner",
      "companyStaff",
      "employee",
      "siteManagement",
      "siteSupervisor",
    ]);
    expect(typeWord(7)).toBe("unknown");
    expect(toAccountRow(raw({ userType: "x" }))?.userType).toBe(0);
  });

  it("shows the email or mobile when there is no name", () => {
    expect(shownName(row({ name: "" }))).toBe("ravi@company1.example");
    expect(shownName(row({ name: "", email: "" }))).toBe("+965 61100000");
  });
});

describe("all accounts: filters in the address", () => {
  it("reads every filter", () => {
    expect(
      readAccountFilters({
        search: "  Ravi   Kumar ",
        type: "employee",
        status: "inactive",
        company: COMPANY.toUpperCase(),
        page: "3",
        limit: "25",
      }),
    ).toEqual({ search: "Ravi Kumar", type: "employee", status: "inactive", company: COMPANY, page: 3, limit: 25 });
  });

  it("drops values it does not know", () => {
    expect(readAccountFilters({ type: "5", status: "2", company: "abc", page: "-1", limit: "1000" })).toEqual({
      search: "",
      type: "",
      status: "",
      company: "",
      page: 1,
      limit: 10,
    });
    expect(readAccountFilters({ type: ["company-owner", "admin"] }).type).toBe("company-owner");
  });

  it("knows when something is filtered", () => {
    expect(isFiltered(readAccountFilters({ page: "2", limit: "50" }))).toBe(false);
    for (const params of [{ search: "a" }, { type: "admin" }, { status: "active" }, { company: COMPANY }]) {
      expect(isFiltered(readAccountFilters(params))).toBe(true);
    }
  });

  it("sends the backend's query names, with the search as typed", () => {
    const filters = readAccountFilters({ search: "+965 5000.1", type: "site-supervisor", status: "active", company: COMPANY, page: "2" });
    expect(accountQuery(filters)).toEqual({
      page: 2,
      limit: 10,
      search: "+965 5000.1",
      userType: 8,
      status: 1,
      companyId: COMPANY,
    });
    expect(accountQuery(readAccountFilters({ status: "inactive" }))).toMatchObject({ status: 2, search: undefined, userType: undefined, companyId: undefined });
  });

  it("maps every type choice to the backend's number", () => {
    expect(TYPE_FILTERS.map((type) => typeFilters[type])).toEqual([1, 2, 3, 4, 5, 6, 8]);
  });
});

describe("all accounts: where a row opens", () => {
  const of = (userType: number, fields: Partial<AccountRow> = {}) => openTarget(row({ userType, ...fields }), ME);

  it("opens the existing page for each kind of account", () => {
    expect(of(2)).toEqual({ kind: "page", path: `/sub-admins/${id(9)}` });
    expect(of(3, { company: { id: id(9), name: "Al Noor" } })).toEqual({ kind: "page", path: `/companies/${id(9)}` });
    expect(of(5)).toEqual({ kind: "page", path: `/companies/${COMPANY}/employees/${id(9)}` });
  });

  it("opens My account only for the admin who is signed in", () => {
    expect(of(1, { id: ME, company: null })).toEqual({ kind: "page", path: "/profile" });
    expect(of(1, { company: null })).toEqual({ kind: "none" });
  });

  it("opens the details dialog for accounts without a page here", () => {
    for (const userType of [4, 6, 8]) expect(of(userType)).toEqual({ kind: "details" });
    expect(of(5, { company: null })).toEqual({ kind: "details" });
  });

  it("links the company page for accounts in a company only", () => {
    expect(companyPath(row())).toBe(`/companies/${COMPANY}`);
    expect(companyPath(row({ company: null }))).toBeNull();
  });
});

describe("all accounts: the CSV file", () => {
  const { t } = createTranslator("en", getDictionary("en"));
  const ar = createTranslator("ar", getDictionary("ar")).t;
  const lines = (text: string) => text.replace(/^\uFEFF/, "").split("\r\n");

  it("quotes every cell and doubles quotes inside", () => {
    expect(csvCell('Al "Noor", Co.\nKuwait')).toBe('"Al ""Noor"", Co.\nKuwait"');
    expect(csvCell(null)).toBe('""');
    expect(csvCell(12)).toBe('"12"');
  });

  it("keeps formulas from running", () => {
    for (const value of ["=1+1", "+965 50001234", "-2", "@SUM(A1)", "\tx", "\rx"]) {
      expect(csvCell(value)).toBe(`"'${value}"`);
    }
    expect(csvCell("Ravi = guard")).toBe('"Ravi = guard"');
  });

  it("starts with a byte order mark and ends lines with CRLF", () => {
    const text = buildCsv([["a", "b"], ["c"]]);
    expect(text.startsWith("\uFEFF")).toBe(true);
    expect(text).toBe('\uFEFF"a","b"\r\n"c"\r\n');
  });

  it("writes dates in Kuwait time and names the file by Kuwait's day", () => {
    expect(csvDateTime("2026-12-08T19:15:00.000Z")).toBe("2026-12-08 22:15");
    expect(csvDateTime(null)).toBe("");
    expect(csvFileName(new Date("2026-12-19T22:30:00.000Z"))).toBe("maham-accounts-2026-12-20.csv");
    expect(csvFileName(new Date("2026-12-19T08:00:00.000Z"))).toBe("maham-accounts-2026-12-19.csv");
  });

  it("has the agreed columns and one line per account", () => {
    const rows = [
      row(),
      row({ id: id(2), userType: 2, name: "Noura Al-Sabah", role: "Operations desk", company: null, active: false, lastLogin: null }),
    ];
    const text = accountsCsv(rows, t, { total: 2 });
    expect(lines(text)).toEqual([
      '"Name","Account type","Role","Company","Email","Mobile","Status","Last sign-in","Created"',
      `"Ravi Kumar Nair","Employee","No role","Al Noor Security Services","ravi@company1.example","'+965 61100000","Active","2026-12-08 22:15","2026-01-02 11:00"`,
      `"Noura Al-Sabah","Sub admin","Operations desk","","ravi@company1.example","'+965 61100000","Inactive","Not recorded","2026-01-02 11:00"`,
      "",
    ]);
  });

  it("writes Arabic words in an Arabic file", () => {
    const text = accountsCsv([row({ name: "أحمد حسن العلي" })], ar, { total: 1 });
    expect(lines(text)[0]).toBe('"الاسم","نوع الحساب","الدور","الشركة","البريد الإلكتروني","رقم الجوال","الحالة","آخر تسجيل دخول","تاريخ الإنشاء"');
    expect(lines(text)[1]).toContain('"أحمد حسن العلي","موظف","بلا دور"');
  });

  it("says in the last line when the list was cut at 5,000", () => {
    expect(EXPORT_MAX_ROWS).toBe(5000);
    const kept = Array.from({ length: 3 }, (_, index) => row({ id: id(index + 1) }));
    const text = accountsCsv(kept, t, { total: 6200 });
    const all = lines(text);
    expect(all).toHaveLength(6);
    expect(all[4]).toBe('"This file has the first 3 of 6,200 accounts. Choose filters on the All accounts page to download the rest."');
    expect(lines(accountsCsv(kept, t, { total: 3 }))).toHaveLength(5);
  });
});

describe("deleteKind", () => {
  const me = "65f0a1b2c3d4e5f607182901";
  const other = "66c000000000000000000099";
  it("never offers Delete for the platform admin, yourself included", () => {
    expect(deleteKind({ id: me, userType: AccountType.ADMIN }, me)).toBeNull();
    expect(deleteKind({ id: other, userType: AccountType.ADMIN }, me)).toBeNull();
  });
  it("never offers Delete for your own account, whatever its type", () => {
    expect(deleteKind({ id: me, userType: AccountType.SUB_ADMIN }, me)).toBeNull();
  });
  it("deletes a company owner with their company", () => {
    expect(deleteKind({ id: other, userType: AccountType.COMPANY_OWNER }, me)).toBe("company");
  });
  it("deletes every other account on its own", () => {
    for (const userType of [
      AccountType.SUB_ADMIN,
      AccountType.COMPANY_STAFF,
      AccountType.EMPLOYEE,
      AccountType.SITE_MANAGEMENT,
      AccountType.SITE_SUPERVISOR,
    ]) {
      expect(deleteKind({ id: other, userType }, me)).toBe("account");
    }
  });
  it("offers nothing for an unknown type", () => {
    expect(deleteKind({ id: other, userType: 7 }, me)).toBeNull();
  });
});
