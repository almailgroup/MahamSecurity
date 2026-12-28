import { describe, expect, it } from "vitest";

import {
  canDecideDelete,
  canDecideProfile,
  deleteQuery,
  deleteRefuseSchema,
  profileChanges,
  profileQuery,
  profileRefuseSchema,
  readDeleteFilters,
  readProfileFilters,
  refusalReason,
  requestersFor,
  toDeleteRequest,
  toProfileRequest,
} from "../requests";

const SITE = "67b300000000000000000001";

describe("account delete requests", () => {
  it("reads the filters from the address, keeping only what the requester type has", () => {
    const filters = readDeleteFilters({ requester: "employee", search: "  Khaled  ", siteStatus: "escalated", companyStatus: "pending", site: SITE, from: "2026-01-01", to: "2026-13-01", page: "2", limit: "25" }, true);
    expect(filters).toMatchObject({ requester: "employee", search: "Khaled", siteStatus: "escalated", companyStatus: "pending", site: SITE, from: "2026-01-01", to: "", page: 2, limit: 25 });
    // Sites have no site step nor site filter; staff cannot choose staff requests.
    expect(readDeleteFilters({ requester: "site", siteStatus: "approved", site: SITE }, true)).toMatchObject({ requester: "site", siteStatus: "", site: "" });
    expect(readDeleteFilters({ requester: "staff" }, false).requester).toBe("employee");
    expect(requestersFor(false)).not.toContain("staff");
    expect(requestersFor(true)).toContain("staff");
  });

  it("builds the backend query with the numbers it expects and an escaped search", () => {
    const query = deleteQuery(readDeleteFilters({ requester: "supervisor", search: "a(b", companyStatus: "rejected" }, true));
    expect(query).toMatchObject({ requesterUserType: 8, companyStatus: 3, page: 1, limit: 10 });
    expect(query.search).toBe("a\\(b");
    expect(query.siteStatus).toBeUndefined();
    expect(deleteQuery(readDeleteFilters({ siteStatus: "escalated" }, true)).siteStatus).toBe(4);
  });

  it("maps a row and decides who may approve", () => {
    const row = toDeleteRequest({
      _id: "67c700000000000000000001",
      userId: "67b400000000000000000002",
      name: "Khaled Fahad Al Kandari",
      requesterUserType: 5,
      siteId: SITE,
      siteName: "Sharq Pearl Residence",
      siteStatus: 2,
      companyStatus: 1,
      companyRejectReason: null,
      siteRejectReason: "",
      accountDeleteReason: "Leaving Kuwait.",
      createdAt: "2026-12-01T08:00:00.000Z",
    });
    expect(row).toMatchObject({ name: "Khaled Fahad Al Kandari", site: { id: SITE, name: "Sharq Pearl Residence" }, reason: "Leaving Kuwait.", siteStatus: 2, companyStatus: 1 });
    const owner = { id: "67b000000000000000000001", userType: 3 };
    expect(canDecideDelete(row, owner)).toBe(true);
    expect(canDecideDelete({ ...row, siteStatus: 1 }, owner)).toBe(false);
    expect(canDecideDelete({ ...row, companyStatus: 3 }, owner)).toBe(false);
    expect(canDecideDelete({ ...row, siteStatus: 4 }, owner)).toBe(true);
    // Nobody decides on their own request, and staff never on another staff member's.
    expect(canDecideDelete({ ...row, userId: owner.id }, owner)).toBe(false);
    expect(canDecideDelete({ ...row, requesterType: 4 }, { id: "67b100000000000000000001", userType: 4 })).toBe(false);
    expect(canDecideDelete({ ...row, requesterType: 4 }, owner)).toBe(true);
    expect(refusalReason({ ...row, companyReason: "", siteReason: "Not yet." })).toBe("Not yet.");
  });

  it("asks for a reason of 3 to 500 characters when refusing", () => {
    expect(deleteRefuseSchema.safeParse({ rejectReason: "  " }).error?.issues[0]?.message).toBe("setup.requests.errors.reasonRequired");
    expect(deleteRefuseSchema.safeParse({ rejectReason: "no" }).error?.issues[0]?.message).toBe("setup.deleteRequests.errors.reasonLength");
    expect(deleteRefuseSchema.safeParse({ rejectReason: "x".repeat(501) }).success).toBe(false);
    expect(deleteRefuseSchema.safeParse({ rejectReason: "Return the radio first." }).success).toBe(true);
  });
});

describe("profile update requests", () => {
  it("reads the filters and builds the backend query (0 pending, 1 approved, 2 rejected, 3 escalated)", () => {
    const filters = readProfileFilters({ companyStatus: "pending", siteStatus: "approved", search: "Joseph.", site: "bad" });
    expect(filters).toMatchObject({ companyStatus: "pending", siteStatus: "approved", search: "Joseph.", site: "" });
    expect(profileQuery(filters)).toMatchObject({ companyStatus: 0, siteStatus: 1, search: "Joseph\\." });
    expect(profileQuery(readProfileFilters({ companyStatus: "rejected", siteStatus: "escalated" }))).toMatchObject({ companyStatus: 2, siteStatus: 3 });
  });

  it("lists only the fields that change, as before and after", () => {
    const changes = profileChanges(
      {
        mobile: { currentValue: "+965 55120031", requestedValue: "+965 55129931" },
        gender: { currentValue: "male", requestedValue: "male" },
        passportExpiryDate: { currentValue: "2027-06-01T00:00:00.000Z", requestedValue: "2027-06-01T09:00:00.000Z" },
        presentAddress: { currentValue: { fullAddress: "Building 4", city: "Hawalli", country: "Kuwait" }, requestedValue: { fullAddress: "Block 2", city: "Salmiya", country: "Kuwait" } },
        profileImage: { currentValue: "", requestedValue: "profile/new.png" },
        weight: { currentValue: "78" },
      },
      "https://images.example",
    );
    expect(changes.map((change) => change.field)).toEqual(["mobile", "profileImage", "presentAddress"]);
    expect(changes[0]).toMatchObject({ before: "+965 55120031", after: "+965 55129931", ltr: true, kind: "text" });
    expect(changes[1]).toMatchObject({ kind: "photo", before: "" });
    expect(changes[1]?.after).toContain("profile/new.png");
    expect(changes[2]).toMatchObject({ before: "Building 4, Hawalli, Kuwait", after: "Block 2, Salmiya, Kuwait" });
  });

  it("maps a row and allows a decision only while the company has not decided and the site step is done", () => {
    const row = toProfileRequest(
      {
        _id: "67c710000000000000000001",
        guardId: { _id: "67b400000000000000000001", name: "Dil Bahadur Gurung" },
        siteManagementId: { _id: SITE, name: "Sharq Pearl Residence" },
        status: 0,
        siteStatus: 1,
        companyStatus: 0,
        mobile: { currentValue: "1", requestedValue: "2" },
      },
      "",
    );
    expect(row.person).toEqual({ id: "67b400000000000000000001", name: "Dil Bahadur Gurung" });
    expect(row.site).toEqual({ id: SITE, name: "Sharq Pearl Residence" });
    expect(canDecideProfile(row)).toBe(true);
    expect(canDecideProfile({ ...row, siteStatus: 3 })).toBe(true);
    expect(canDecideProfile({ ...row, siteStatus: 0 })).toBe(false);
    expect(canDecideProfile({ ...row, status: 1, companyStatus: 1 })).toBe(false);
  });

  it("asks for a reason of 10 to 250 characters when refusing, like the server", () => {
    expect(profileRefuseSchema.safeParse({ rejectionReason: "Too short" }).error?.issues[0]?.message).toBe("setup.profileRequests.errors.reasonLength");
    expect(profileRefuseSchema.safeParse({ rejectionReason: "x".repeat(251) }).success).toBe(false);
    expect(profileRefuseSchema.safeParse({ rejectionReason: "The civil ID copy is not readable." }).success).toBe(true);
  });
});
