import { describe, expect, it } from "vitest";

import {
  graceListQuery,
  graceSchema,
  groupSchema,
  memberSchema,
  readGraceFilters,
  toAssignments,
  toBaseline,
  toGraceGroup,
  toGracePreview,
  toGraceRules,
  toGroupDetails,
} from "../grace";

const SITE = "67b300000000000000000002";
const GROUP = "67c740000000000000000001";
const PERSON = "67b400000000000000000001";

describe("attendance grace", () => {
  it("reads the view, workforce and person from the address", () => {
    expect(readGraceFilters({})).toMatchObject({ view: "company", workforce: "employee", person: "", page: 1, limit: 10 });
    expect(readGraceFilters({ view: "people", workforce: "supervisor", person: PERSON, search: " Sunil " })).toMatchObject({ view: "people", workforce: "supervisor", person: PERSON, search: "Sunil" });
    expect(readGraceFilters({ view: "other", person: "x" })).toMatchObject({ view: "company", person: "" });
  });

  it("escapes the search for the site and people lists, sends isPermission, and leaves the group list's own escaping alone", () => {
    expect(graceListQuery(readGraceFilters({ view: "sites", search: "a+b" }))).toMatchObject({ search: "a\\+b", isPermission: true });
    expect(graceListQuery(readGraceFilters({ view: "people", workforce: "supervisor" }))).toMatchObject({ isPermission: true, isActive: 1 });
    expect(graceListQuery(readGraceFilters({ view: "groups", search: "a+b", workforce: "supervisor" }))).toEqual({ page: 1, limit: 10, search: "a+b", assigneeUserType: 8 });
  });

  it("maps rules, the baseline, groups and the check", () => {
    const rules = toGraceRules([
      { _id: "67c730000000000000000002", scopeType: "SITE", siteManagmentId: { _id: SITE, name: "Salmiya Gate Offices" }, lateCheckInTime: 15, earlyCheckOutTime: 5 },
      { _id: "67c730000000000000000004", scopeType: "GUARD", guardId: PERSON, lateCheckInTime: 5, earlyCheckOutTime: 0 },
    ]);
    expect(rules[0]).toMatchObject({ scope: "SITE", targetId: SITE, targetName: "Salmiya Gate Offices", late: 15, early: 5 });
    expect(rules[1]).toMatchObject({ scope: "GUARD", targetId: PERSON, early: 0 });
    expect(toBaseline({ configId: null, lateCheckInTime: 15, earlyCheckOutTime: 15, sourceType: "DEFAULT" })).toMatchObject({ configId: "", source: "DEFAULT" });
    const group = toGraceGroup({ _id: GROUP, name: "Night shift patrol team", memberCount: 3, graceConfig: { _id: "67c730000000000000000003", lateCheckInTime: 20, earlyCheckOutTime: 10 } });
    expect(group).toMatchObject({ name: "Night shift patrol team", memberCount: 3, rule: { late: 20, early: 10 } });
    expect(toGraceGroup({ _id: GROUP, name: "Gate", graceConfig: null }).rule).toBeNull();
    const details = toGroupDetails({ _id: GROUP, name: "Night", members: [{ _id: PERSON, name: "Dil Bahadur Gurung", guardNumber: "ABS-2001" }] });
    expect(details.members).toEqual([{ id: PERSON, name: "Dil Bahadur Gurung", number: "ABS-2001", email: "" }]);
    expect(details.memberIds).toEqual([PERSON]);
    expect(toAssignments([{ guardId: PERSON, groupId: GROUP, groupName: "Night" }]).get(PERSON)).toEqual({ groupId: GROUP, groupName: "Night" });
    expect(toGracePreview({ sourceType: "SITE", siteName: "Sharq", siteSource: "PROFILE", lateCheckInTime: 15, earlyCheckOutTime: 5 })).toMatchObject({ source: "SITE", siteSource: "PROFILE", late: 15 });
    expect(toGracePreview({ sourceType: "SOMETHING" })).toMatchObject({ source: "DEFAULT", siteSource: "NONE" });
  });

  it("checks minutes from 0 to 240, group names and the person to add", () => {
    expect(graceSchema.safeParse({ late: "0", early: "240" }).success).toBe(true);
    expect(graceSchema.safeParse({ late: "241", early: "5" }).error?.issues[0]?.message).toBe("setup.ranges.m0to240");
    expect(groupSchema.safeParse({ name: " ", description: "" }).error?.issues[0]?.message).toBe("setup.grace.errors.groupName");
    expect(groupSchema.safeParse({ name: "Night", description: "x".repeat(501) }).error?.issues[0]?.message).toBe("setup.grace.errors.groupDescription");
    expect(memberSchema.safeParse({ personId: "" }).error?.issues[0]?.message).toBe("setup.grace.groups.errors.person");
  });
});
