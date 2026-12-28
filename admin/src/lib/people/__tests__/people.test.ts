import { describe, expect, it } from "vitest";

import { canPanelAccess, findPanelPage, visiblePanelMenu } from "../../../config/company-panel";
import { peopleAccess } from "../../../config/company-people";
import { employeeTypeSchema, toEmployeeTypeRows } from "../employee-types";
import { leaveOverrides, toLeaveBalances, toPolicyPreview } from "../leave";
import { HIDDEN_FOR_COMPANY, sectionOf, toCompanySections } from "../permission-sections";
import { toPersonEditValues, toSupervisorRows } from "../person-details";
import { ageOn, parseIds, parseWeekOff, personBody, personFormSchema, storedPersonMobile } from "../person-form";
import { qrPicture } from "../qr";
import { kmToMetres, metresToKm, radiusParts, siteBody, siteFormSchema } from "../sites";

const ID = "67c230000000000000000001";
const TYPE = "67c200000000000000000001";
const POLICY = "67c260000000000000000001";
const COUNTRY = "67c270000000000000000001";

const owner = { userType: 3, permissions: [] };
const site = { userType: 6, permissions: [] };
const staff = (...permissions: string[]) => ({ userType: 4, permissions });

const goodPerson = {
  name: "Abdul Karim Hossain",
  email: "karim@example.com",
  dial: "965",
  mobile: "66122004",
  password: "Maham@12345",
  gender: "male",
  dateOfBirth: "1990-05-03",
  height: "175",
  weight: "72.5",
  nationality: COUNTRY,
  guardType: TYPE,
  siteId: "",
  leavePolicyId: POLICY,
  joinDate: "2026-01-04",
  weekOffDays: "5",
  qualification: "",
  experience: "2.5",
  assetReturn: "",
  notes: "",
  address: "House 7, Street 2, Salmiya",
  countryId: COUNTRY,
  stateId: "",
  cityId: "",
  presentSame: true,
  presentAddress: "",
  presentStreet: "",
  presentZip: "",
  civilId: "290050312345",
  civilIdExpiry: "2027-12-31",
  passportNumber: "",
  passportExpiry: "",
  licence: "",
  licenceExpiry: "",
  number: "",
};

describe("people access rules", () => {
  it("lets the owner do everything in the company panel", () => {
    for (const rule of Object.values(peopleAccess)) expect(canPanelAccess(owner, rule)).toBe(true);
  });

  it("gives staff exactly their role's keys", () => {
    const desk = staff("employee_list", "employee_view", "site_supervisor_list");
    expect(canPanelAccess(desk, peopleAccess.employees)).toBe(true);
    expect(canPanelAccess(desk, peopleAccess.employeeView)).toBe(true);
    expect(canPanelAccess(desk, peopleAccess.employeeAdd)).toBe(false);
    expect(canPanelAccess(desk, peopleAccess.employeeEdit)).toBe(false);
    expect(canPanelAccess(desk, peopleAccess.supervisorView)).toBe(false);
    expect(canPanelAccess(desk, peopleAccess.staff)).toBe(false);
    expect(canPanelAccess(desk, peopleAccess.anyPassword)).toBe(false);
    expect(canPanelAccess(staff("site_supervisor_changes_password"), peopleAccess.anyPassword)).toBe(true);
    // Add needs the list key too, like the server's route guards.
    expect(canPanelAccess(staff("employee_add"), peopleAccess.employeeAdd)).toBe(false);
  });

  it("gives site management its employees, supervisors and QR code, never the company's pages", () => {
    const menu = visiblePanelMenu("site", site).flatMap((group) => group.items.map((item) => ("page" in item ? item.page : item.id)));
    expect(menu).toEqual(expect.arrayContaining(["siteEmployees", "siteSupervisors", "siteQr"]));
    expect(menu).not.toContain("companySites");
    expect(canPanelAccess(site, peopleAccess.employees, "company")).toBe(false);
  });

  it("finds the new pages from their addresses", () => {
    expect(findPanelPage("/company/employees")).toBe("companyEmployees");
    expect(findPanelPage("/company/employees/new")).toBe("companyEmployeeNew");
    expect(findPanelPage(`/company/employees/${ID}/edit`)).toBe("companyEmployees");
    expect(findPanelPage("/company/roles/new")).toBe("companyRoleNew");
    expect(findPanelPage("/site/qr")).toBe("siteQr");
  });
});

describe("employee form", () => {
  const today = "2026-12-28";

  it("accepts a complete employee and builds the server's body", () => {
    const checked = personFormSchema("employee", "add", today).safeParse(goodPerson);
    expect(checked.success).toBe(true);
    if (!checked.success) return;
    const body = personBody("employee", "add", checked.data, { country: "Kuwait", state: "", city: "", presentCountry: "", presentState: "", presentCity: "" }, { documents: [], removeDocuments: [] });
    expect(body).toMatchObject({ name: "Abdul Karim Hossain", mobile: "+965 66122004", guardType: TYPE, siteManagementId: null, weekOffDays: [5], experience: 2.5 });
    expect(body.presentAddress).toMatchObject({ fullAddress: "House 7, Street 2, Salmiya", country: "Kuwait" });
    // An empty passport is left out: the server refuses empty passport fields.
    expect(body).not.toHaveProperty("passportNumber");
    expect(body.password).toBe("Maham@12345");
  });

  it("asks for a contact, a civil ID or passport, and an adult", () => {
    const checked = personFormSchema("employee", "add", today).safeParse({ ...goodPerson, email: "", mobile: "", civilId: "", dateOfBirth: "2012-01-01" });
    expect(checked.success).toBe(false);
    const fields = checked.error?.issues.map((issue) => issue.path[0]) ?? [];
    expect(fields).toEqual(expect.arrayContaining(["email", "civilId", "dateOfBirth"]));
  });

  it("needs sites for a site supervisor but no employee type", () => {
    const schema = personFormSchema("supervisor", "add", today);
    expect(schema.safeParse({ ...goodPerson, guardType: "", siteIds: "" }).success).toBe(false);
    expect(schema.safeParse({ ...goodPerson, guardType: "", siteIds: "67b300000000000000000001" }).success).toBe(true);
  });

  it("does not ask for a password when editing", () => {
    expect(personFormSchema("employee", "edit", today).safeParse({ ...goodPerson, password: "", number: "ABS-3001" }).success).toBe(true);
  });

  it("reads small helpers", () => {
    expect(storedPersonMobile("965", "")).toBe("");
    expect(parseWeekOff("6,1,1,9,x")).toEqual([1, 6]);
    expect(parseIds(`${ID}, nope, ${ID}`)).toEqual([ID]);
    expect(ageOn("2008-12-29", "2026-12-28")).toBe(17);
    expect(ageOn("2008-12-28", "2026-12-28")).toBe(18);
  });

  it("turns a stored employee into form values", () => {
    const values = toPersonEditValues(
      "employee",
      {
        _id: ID,
        name: "Ram Bahadur Thapa Magar",
        mobile: "+965 66122002",
        isActive: 1,
        guardType: { _id: TYPE, title: "Security guard" },
        siteDetails: { _id: "67b300000000000000000001", name: "Sharq Pearl Residence" },
        guard: { gender: "Male", guardNumber: "ABS-3003", weekOffDays: [5, 9], leavePolicyId: POLICY, assetReturnEnabled: false, dateOfBirth: "1990-05-02T21:00:00.000Z" },
      },
      "Asia/Kuwait",
    );
    expect(values).toMatchObject({ gender: "male", number: "ABS-3003", guardTypeId: TYPE, siteId: "67b300000000000000000001", weekOffDays: [5], leavePolicyId: POLICY, assetReturn: "no", dateOfBirth: "1990-05-03", dial: "965", digits: "66122002" });
    expect(toPersonEditValues("employee", null, "Asia/Kuwait")).toBeNull();
  });

  it("reads site supervisor rows", () => {
    expect(toSupervisorRows([{ _id: ID, name: "Rajesh", supervisorNumber: "SUP-401", sites: [{ _id: "x", name: "Sharq" }], isActive: 2 }, { name: "no id" }])).toEqual([
      { id: ID, name: "Rajesh", email: "", mobile: "", number: "SUP-401", sites: ["Sharq"], active: false, photo: "" },
    ]);
  });
});

describe("employee types", () => {
  it("uses the server's limits: letters only when adding, 5 to 50 characters", () => {
    expect(employeeTypeSchema("add").safeParse({ title: "Driver security" }).success).toBe(true);
    expect(employeeTypeSchema("add").safeParse({ title: "Gate" }).success).toBe(false);
    expect(employeeTypeSchema("add").safeParse({ title: "Guard 24/7" }).success).toBe(false);
    // The server's update has no character rule.
    expect(employeeTypeSchema("edit").safeParse({ title: "Guard 24/7" }).success).toBe(true);
  });

  it("reads rows", () => {
    expect(toEmployeeTypeRows([{ _id: TYPE, title: "Security guard", isActive: 2 }, { title: "no id" }])).toEqual([{ id: TYPE, title: "Security guard", active: false }]);
  });
});

describe("sites", () => {
  const goodSite = {
    name: "Kuwait Towers Visitor Gate",
    email: "site5@example.com",
    dial: "965",
    mobile: "55211000",
    password: "Maham@12345",
    address: "Block 2, Street 30, Sharq",
    countryId: COUNTRY,
    stateId: "",
    cityId: "",
    latitude: "29.3897",
    longitude: "48.0028",
    radius: "300",
  };

  it("keeps metres in the form and kilometres on the server", () => {
    expect(kmToMetres(0.3)).toBe(300);
    expect(kmToMetres(0)).toBeNull();
    expect(metresToKm(150)).toBe(0.15);
    expect(radiusParts(2.5)).toEqual({ value: 2.5, unit: "km" });
    expect(radiusParts(0.08)).toEqual({ value: 80, unit: "m" });
  });

  it("checks the form and builds the body", () => {
    const checked = siteFormSchema("add").safeParse(goodSite);
    expect(checked.success).toBe(true);
    if (!checked.success) return;
    expect(siteBody("add", checked.data, { country: "Kuwait", state: "", city: "" })).toMatchObject({ allowedRadius: 0.3, latitude: 29.3897, longitude: 48.0028, mobile: "+965 55211000", password: "Maham@12345" });
    expect(siteBody("edit", checked.data, { country: "Kuwait", state: "", city: "" }, ID)).toMatchObject({ siteId: ID });
  });

  it("refuses a point outside the world and a radius out of range", () => {
    const checked = siteFormSchema("add").safeParse({ ...goodSite, latitude: "95", radius: "0" });
    expect(checked.error?.issues.map((issue) => issue.path[0])).toEqual(expect.arrayContaining(["latitude", "radius"]));
  });

  it("draws the QR code as one path without the key in it", () => {
    const picture = qrPicture("practice-qr-secret-not-for-browsers");
    expect(picture?.size).toBeGreaterThan(20);
    expect(picture?.path).toMatch(/^M\d/);
    expect(picture?.path).not.toContain("practice");
    expect(qrPicture("")).toBeNull();
  });
});

describe("leave policy change", () => {
  const next = [
    { code: "AL", name: "Annual leave", allocated: 35, taken: 3, remaining: 32 },
    { code: "SL", name: "Sick leave", allocated: 15, taken: 0, remaining: 15 },
  ];

  it("sends only changed days within the policy's", () => {
    expect(leaveOverrides(next, { AL: "30", SL: "15" })).toEqual({ ok: true, overrides: [{ leaveCode: "AL", allocatedDays: 30 }] });
    expect(leaveOverrides(next, { AL: "" })).toEqual({ ok: true, overrides: [] });
    expect(leaveOverrides(next, { SL: "16" })).toEqual({ ok: false, code: "SL" });
    expect(leaveOverrides(next, { AL: "-1" })).toEqual({ ok: false, code: "AL" });
  });

  it("reads balances and the preview", () => {
    expect(toLeaveBalances({ assignment: { policyName: "Standard", effectiveFrom: "2026-01-01" }, leaveBalances: [{ leaveCode: "AL", leaveName: "Annual leave", allocatedDays: 30, takenDays: 4 }] })).toEqual({
      policyName: "Standard",
      since: "2026-01-01",
      balances: [{ code: "AL", name: "Annual leave", allocated: 30, taken: 4, remaining: 26 }],
    });
    expect(toLeaveBalances(null)).toEqual({ policyName: "", since: "", balances: [] });
    const preview = toPolicyPreview({ newPolicyId: POLICY, newPolicyName: "Night shift leave", oldLeaveSummary: [], newLeaveSummary: [{ leaveCode: "AL", allocated: 35, taken: 3, remaining: 32 }, { allocated: 1 }] });
    expect(preview?.next).toEqual([{ code: "AL", name: "AL", allocated: 35, taken: 3, remaining: 32 }]);
  });
});

describe("role permission sections", () => {
  it("puts each key in a plain section", () => {
    expect(sectionOf("employee_type_add")).toBe("employeeTypes");
    expect(sectionOf("employee_list_notes")).toBe("notes");
    expect(sectionOf("site_supervisor_view")).toBe("siteSupervisors");
    expect(sectionOf("site_qr")).toBe("sites");
  });

  it("groups the server's modules into sections in menu order and hides admin-only keys", () => {
    const item = (id: string, permissionName: string) => ({ _id: id, permissionName, showName: permissionName, moduleName: "Guard" });
    const sections = toCompanySections(
      {
        Guard: [item("1", "employee_list"), item("2", "employee_type_list"), item("3", "admin_changes_password")],
        Dashboard: [item("4", "company_dashboard")],
        Mystery: [{ _id: "5", permissionName: "brand_new_key", showName: "Brand new", moduleName: "Mystery" }],
      },
      (section) => `#${section}`,
    );
    expect(sections.map((section) => section.module)).toEqual(["#home", "#employees", "#employeeTypes", "Mystery"]);
    expect(sections.flatMap((section) => section.items.map((entry) => entry.key))).not.toContain(HIDDEN_FOR_COMPANY[1]);
  });
});
