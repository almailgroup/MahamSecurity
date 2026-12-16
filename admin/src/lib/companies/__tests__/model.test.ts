import { describe, expect, it } from "vitest";

import { formatDay, formatKwd, monthNames } from "../format";
import {
  companiesPerPackage,
  rowsOf,
  toCompany,
  toDashboardTotals,
  toEmployee,
  toEmployeeDetails,
  toMonthlyRevenue,
  toPackage,
  toSiteDetails,
} from "../model";

describe("company rows", () => {
  const row = {
    _id: "65f0a1b2c3d4e5f607182907",
    name: "Fahad Al-Mutairi",
    cmpName: "Gulf Shield Security",
    email: "owner@gulfshield.example",
    mobile: "+965 50001234",
    isActive: 1,
    expiryDate: "2027-01-31T21:00:00.000Z",
    guardLimit: 50,
    siteLimit: 5,
    profileImage: "profile/1_a.png",
    attendanceTimezone: "Asia/Kuwait",
    packageId: {
      _id: "66b000000000000000000001",
      title: "Gold",
      amount: 25.5,
      guardLimit: 50,
      siteLimit: 5,
    },
  };

  it("maps the list row", () => {
    const company = toCompany(row);
    expect(company).toMatchObject({
      companyName: "Gulf Shield Security",
      ownerName: "Fahad Al-Mutairi",
      active: true,
      guardLimit: 50,
    });
    expect(company.package).toEqual({
      id: "66b000000000000000000001",
      title: "Gold",
      amount: 25.5,
      guardLimit: 50,
      siteLimit: 5,
    });
  });

  it("copes with missing parts", () => {
    const company = toCompany({
      _id: "x",
      name: "Owner Only",
      isActive: 2,
      packageId: {},
    });
    expect(company.companyName).toBe("Owner Only");
    expect(company.active).toBe(false);
    expect(company.package).toBeNull();
  });

  it("counts companies per package", () => {
    const counts = companiesPerPackage([toCompany(row), toCompany(row), toCompany({ _id: "y", packageId: null })]);
    expect(counts.get("66b000000000000000000001")).toBe(2);
    expect(counts.size).toBe(1);
  });
});

describe("package rows", () => {
  it("treats `data: {}` (no packages) as an empty list", () => {
    expect(rowsOf({})).toEqual([]);
    expect(rowsOf(undefined)).toEqual([]);
    expect(rowsOf([{ _id: "a" }, null, "x"])).toEqual([{ _id: "a" }]);
  });

  it("maps a package", () => {
    expect(
      toPackage({
        _id: "p",
        title: "Silver",
        amount: "12.5",
        guardLimit: 20,
        siteLimit: 2,
        interval: "",
      }),
    ).toEqual({
      id: "p",
      title: "Silver",
      amount: 12.5,
      guardLimit: 20,
      siteLimit: 2,
      interval: 0,
    });
  });
});

describe("drill-down rows", () => {
  it("maps an employee row", () => {
    const employee = toEmployee({
      _id: "e",
      name: "Ravi Kumar",
      isActive: 1,
      isDocumentExpired: true,
      guard: { guardNumber: "G-101", joinDate: "2025-04-01T00:00:00.000Z" },
      guardType: { title: "Guard" },
      siteDetails: { name: "Avenues Mall" },
    });
    expect(employee).toMatchObject({
      number: "G-101",
      type: "Guard",
      site: "Avenues Mall",
      documentsExpired: true,
      active: true,
    });
  });

  it("maps employee details without trusting odd values", () => {
    const details = toEmployeeDetails({
      _id: "e",
      guard: {
        gender: "Female",
        weekOffDays: [5, 6, 9, "x"],
        presentAddress: { fullAddress: "Salmiya" },
      },
      guardDocuments: [{ fileUrl: "documents/a.pdf", name: "Civil ID" }, { name: "no file" }],
    });
    expect(details.gender).toBe("female");
    expect(details.weekOffDays).toEqual([5, 6]);
    expect(details.presentAddress).toBe("Salmiya");
    expect(details.files).toEqual([{ url: "documents/a.pdf", name: "Civil ID" }]);
  });

  it("reads a site's point as latitude, longitude", () => {
    const site = toSiteDetails({
      _id: "s",
      location: { type: "Point", coordinates: [47.97, 29.37] },
      allowedRadius: 0.5,
    });
    expect(site.point).toEqual([29.37, 47.97]);
    expect(site.radius).toBe(0.5);
    expect(toSiteDetails({ _id: "s", location: { coordinates: [0, 0] } }).point).toBeNull();
  });
});

describe("dashboard", () => {
  it("maps totals, with 0 for anything missing", () => {
    const totals = toDashboardTotals({
      company: { totalCompanies: 31, todayCompanies: 2 },
      supportTicket: { pendingCompanySupportTickets: 3 },
    });
    expect(totals).toMatchObject({
      companies: 31,
      companiesToday: 2,
      openTickets: 3,
      employees: 0,
    });
  });

  it("places revenue by month name", () => {
    const months = toMonthlyRevenue([
      { month: "January", amount: 100 },
      { month: "March", amount: 25.5 },
    ]);
    expect(months).toHaveLength(12);
    expect(months[0]).toBe(100);
    expect(months[2]).toBe(25.5);
    expect(months[1]).toBe(0);
  });
});

describe("formats", () => {
  it("writes dinars with 3 decimals and Latin digits", () => {
    expect(formatKwd(12.5, "en-GB")).toBe("KWD 12.500");
    expect(formatKwd(1234, "ar-u-nu-latn")).toBe("KWD 1,234.000");
  });

  it("writes days as 8 Dec 2026", () => {
    expect(formatDay("2026-12-08", "en-GB")).toBe("8 Dec 2026");
    expect(formatDay("2026-12-31T21:00:00.000Z", "en-GB", "Asia/Kuwait")).toBe("1 Jan 2027");
    expect(formatDay("", "en-GB")).toBe("");
  });

  it("names months in the page language", () => {
    expect(monthNames("en-GB")[0]).toBe("Jan");
    expect(monthNames("ar-u-nu-latn", "long")[0]).toBe("يناير");
  });
});
