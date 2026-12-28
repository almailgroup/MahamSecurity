import { describe, expect, it } from "vitest";

import { assetSchema, canGive, canGiveOn, canTakeBack, giveSchema, holderOf as assetHolder, toAsset } from "../assets";
import { checkUploads } from "../common";
import { complaintQuery, complaintSchema, holderOf, readComplaintFilters, toComplaint } from "../complaints";
import { canClose, deliveryQuery, deliverySchema, kindSchema, nextStep, readDeliveryFilters, toDelivery } from "../deliveries";
import { canAssign, canGiveToSite, canReply, incidentQuery, incidentSchema, readIncidentFilters, toIncident } from "../incidents";
import { noteQuery, noteSchema, readNoteFilters } from "../notes";
import { canDeleteTask, canEditTask, dayLabel, taskSchema, toTask, toTaskDay } from "../tasks";
import { readVisitorFilters, toVisitor, visitState, visitorQuery } from "../visitors";

const ID = "67c510000000000000000001";
const OWNER = { id: "67b000000000000000000001", userType: 3, roleId: "" };
const errors = (result: { success: boolean; error?: { issues: { path: PropertyKey[]; message: string }[] } }) =>
  Object.fromEntries((result.error?.issues ?? []).map((issue) => [String(issue.path[0]), issue.message]));

describe("incidents", () => {
  const row = toIncident(
    {
      _id: ID,
      subject: "Broken window",
      incidentTypeId: { _id: "67c500000000000000000001", title: { en: "Theft", ar: "سرقة" } },
      createdByType: 6,
      siteManagementId: { _id: "67b300000000000000000001", name: "Sharq Pearl Residence" },
      incidentDate: "2026-12-27T20:00:00.000Z",
      status: "pending",
      companyResponse: [],
      location: { coordinates: [47.98, 29.37] },
    },
    "https://files.example/",
    "ar",
  );

  it("reads a report in the page language", () => {
    expect(row.type).toEqual({ id: "67c500000000000000000001", name: "سرقة" });
    expect(row.filedBy).toBe("site");
    expect(row.site?.name).toBe("Sharq Pearl Residence");
    expect(row.lat).toBe(29.37);
    expect(row.lng).toBe(47.98);
  });

  it("lets the company reply and assign, but not give a site its own report", () => {
    expect(canReply(row, OWNER)).toBe(true);
    expect(canAssign(row)).toBe(true);
    expect(canGiveToSite(row)).toBe(false);
    expect(canReply({ ...row, status: "close" }, OWNER)).toBe(false);
    expect(canReply({ ...row, assignType: 4, assignedRole: { id: "r1", name: "Desk" } }, { id: "s1", userType: 4, roleId: "r1" })).toBe(true);
    expect(canReply({ ...row, assignType: 4, assignedRole: { id: "r1", name: "Desk" } }, { id: "s1", userType: 4, roleId: "r2" })).toBe(false);
  });

  it("refuses a time later than now in the company zone", () => {
    const schema = incidentSchema({ day: "2026-12-28", time: "10:00" });
    const base = { typeId: "67c500000000000000000001", subject: "Broken window", description: "The glass is cracked.", address: "", lat: "", lng: "" };
    expect(errors(schema.safeParse({ ...base, date: "2026-12-28", time: "11:00" })).time).toBe("ops.incidents.errors.future");
    expect(schema.safeParse({ ...base, date: "2026-12-28", time: "09:00" }).success).toBe(true);
  });

  it("escapes the search the server turns into a pattern", () => {
    const filters = readIncidentFilters({ search: "a+b (c)", filed: "supervisor", supervisor: "67b500000000000000000001" });
    expect(incidentQuery(filters, "company").search).toBe("a\\+b \\(c\\)");
    expect(incidentQuery(filters, "company").siteSupervisorId).toBe("67b500000000000000000001");
    expect(incidentQuery({ ...filters, site: "67b300000000000000000001" }, "site").siteId).toBeUndefined();
  });
});

describe("tasks", () => {
  const task = toTask(
    { _id: "t1", title: "Check the fire extinguishers", type: 1, priority: 3, userType: 5, guard: { _id: "g1", name: "Dil", isActive: 1 }, startDate: "2026-12-26T21:00:00.000Z", endDate: "2027-01-10T21:00:00.000Z", status: 1, createdBy: { _id: OWNER.id, name: "Nawaf" }, hasStartedScheduledTasks: false },
    "",
    "Asia/Kuwait",
  );

  it("reads days in the company zone", () => {
    expect(task.start).toBe("2026-12-27");
    expect(task.end).toBe("2027-01-11");
    expect(task.priority).toBe("high");
  });

  it("lets only the creator change or delete a task that has not started", () => {
    expect(canEditTask(task, OWNER, "2026-12-28")).toBe(true);
    expect(canDeleteTask(task, OWNER)).toBe(true);
    expect(canDeleteTask({ ...task, started: true }, OWNER)).toBe(false);
    expect(canDeleteTask(task, { id: "other", userType: 4, roleId: "" })).toBe(false);
  });

  it("names a completed day that waits for approval", () => {
    const day = toTaskDay({ _id: "d1", status: 3, isApproved: 0, task: { _id: "t1", userType: 5 } }, "", "Asia/Kuwait");
    expect(dayLabel(day)).toBe("waiting");
    expect(dayLabel({ ...day, approved: true })).toBe("completed");
  });

  it("keeps the old form's limits", () => {
    const result = taskSchema("2026-12-28", false).safeParse({ workforce: "employee", assignee: "", schedule: "", type: "once", title: "Tidy", description: "short", start: "2026-12-28", end: "", days: "", priority: "medium" });
    const found = errors(result);
    expect(found.title).toBeDefined();
    expect(found.description).toBeDefined();
    expect(found.assignee).toBeDefined();
  });
});

describe("visitors", () => {
  it("shows today's visitors first and needs both ends of a date range", () => {
    const today = readVisitorFilters({});
    expect(today.view).toBe("today");
    expect(visitorQuery(today, "company", "2026-12-28")).toMatchObject({ fromDate: "2026-12-28", toDate: "2026-12-28" });
    const oneEnd = readVisitorFilters({ view: "dates", from: "2026-12-01" });
    expect(visitorQuery(oneEnd, "company", "2026-12-28")).toMatchObject({ fromDate: "2026-12-01", toDate: "2026-12-01" });
  });

  it("reads who is inside", () => {
    const row = toVisitor({ _id: "v1", name: "Jean-Pierre Dubois", purpose: 2, checkIn: "2026-12-28T06:00:00.000Z", checkOut: null, site: { _id: "s1", name: "Sharq" } }, "");
    expect(row.purpose).toBe("meeting");
    expect(visitState(row, Date.parse("2026-12-28T08:00:00.000Z"))).toBe("inside");
    expect(visitState({ ...row, checkOut: "2026-12-28T09:00:00.000Z" })).toBe("left");
  });
});

describe("complaints", () => {
  it("reads who has it now", () => {
    const row = toComplaint({ _id: "c1", subject: "Late bus", reviewStatus: 1, assignType: 4, assignToRoleData: { roleName: "Night desk" }, assignToUsersData: [{ name: "Noura" }], complainType: 2 }, "");
    expect(holderOf(row)).toEqual({ kind: "role", name: "Night desk: Noura" });
    expect(holderOf({ ...row, review: "pending" }).kind).toBe("owner");
  });

  it("filters by who filed it, and the review only for the owner", () => {
    const filters = readComplaintFilters({ filed: "site", review: "pending" });
    expect(complaintQuery(filters, "company", true)).toMatchObject({ creatorUserType: 6, reviewStatus: 0 });
    expect(complaintQuery(filters, "company", false).reviewStatus).toBeUndefined();
    const siteFilters = readComplaintFilters({ scope: "supervisor" });
    expect(complaintQuery(siteFilters, "site", false)).toMatchObject({ listScope: "assigned", userType: 8 });
  });

  it("keeps the server's subject rules", () => {
    expect(errors(complaintSchema.safeParse({ subject: "Bus!", description: "The bus is late.", priority: "high" })).subject).toBe("ops.complaints.errors.subjectChars");
    expect(complaintSchema.safeParse({ subject: "تأخر الحافلة", description: "The bus is late.", priority: "high" }).success).toBe(true);
  });
});

describe("notes", () => {
  it("reads the writer from the URL and keeps the old form's limits", () => {
    expect(readNoteFilters({ writer: "supervisor" }, "site").writer).toBe("supervisor");
    expect(readNoteFilters({ writer: "company" }, "site").writer).toBe("site");
    expect(noteQuery(readNoteFilters({ writer: "employee", search: "gate (1)" }, "company"))).toMatchObject({ userType: 5, search: "gate \\(1\\)" });
    expect(errors(noteSchema.safeParse({ title: "A", description: "Hi" }))).toEqual({ title: "ops.notes.errors.titleLength", description: "ops.notes.errors.descriptionLength" });
  });
});

describe("deliveries", () => {
  const row = toDelivery({ _id: "d1", origin: 2, status: 3, deliveryType: { title: { en: "Parcel", ar: "طرد" } }, documents: [{ name: "a.pdf", fileUrl: "x/a.pdf" }] }, "https://files.example/", "en");

  it("offers site management its next step", () => {
    expect(row.kind).toBe("Parcel");
    expect(nextStep(row)).toBe("approve");
    expect(nextStep({ ...row, status: "approved" })).toBe("close");
    expect(canClose({ ...row, status: "closed" })).toBe(false);
  });

  it("asks for a time later than now and a kind name in four languages", () => {
    const schema = deliverySchema({ day: "2026-12-28", time: "10:00" });
    expect(errors(schema.safeParse({ kind: "67c580000000000000000001", date: "2026-12-28", time: "09:00", comment: "Parcel" })).time).toBe("ops.deliveries.errors.past");
    expect(errors(schema.safeParse({ kind: "67c580000000000000000001", date: "2026-12-29", time: "09:00", comment: "Parcel", fileCount: "0" }))).toEqual({ files: "ops.deliveries.errors.files" });
    expect(errors(kindSchema.safeParse({ en: "Parcel", ar: "طرد", hi: "", ur: "--" }))).toEqual({ hi: "ops.deliveries.errors.kindName", ur: "ops.deliveries.errors.kindChars" });
  });

  it("sends the search as typed (the server escapes it)", () => {
    expect(deliveryQuery(readDeliveryFilters({ search: "flat (2)" }), "site")).toMatchObject({ search: "flat (2)", siteManagementId: undefined });
  });
});

describe("assets", () => {
  const atSite = toAsset({ _id: "a1", name: "Radio", status: 3, isActive: 1, currentSiteIds: ["s1"], currentSiteName: "Sharq", currentSupervisorName: "Sunil", activeAssignment: { batchId: "b", batchStatus: 2, level: 1 } }, "");

  it("offers the old portal's buttons for where the asset is", () => {
    expect(assetHolder(atSite)).toBe("Sharq · Sunil");
    expect(canTakeBack(atSite)).toBe(true);
    expect(canGiveOn(atSite)).toBe(true);
    expect(canGive(atSite)).toBe(false);
    const withEmployee = toAsset({ _id: "a2", status: 4, isActive: 1, currentGuardName: "Dil", activeAssignment: { batchId: "b", batchStatus: 2, level: 1 } }, "");
    // An employee's asset from a company-to-site hand-over is returned by the site first.
    expect(canTakeBack(withEmployee)).toBe(false);
  });

  it("keeps the form's rules", () => {
    const found = errors(assetSchema.safeParse({ name: "Radio!", serial: "MS 1", category: "x", condition: "new", description: "" }));
    expect(found).toEqual({ name: "ops.assets.errors.nameChars", serial: "ops.assets.errors.serialChars", category: "ops.assets.errors.category", condition: "ops.assets.errors.condition" });
    expect(errors(giveSchema.safeParse({ target: "employee", site: "67b300000000000000000001", person: "", notes: "" })).person).toBe("ops.assets.errors.employee");
  });
});

describe("files", () => {
  it("keeps each form's file limits", () => {
    expect(checkUploads("asset", [{ name: "manual.pdf", type: "application/pdf", size: 10 }])).toMatchObject({ kind: "wrongType" });
    expect(checkUploads("delivery", [{ name: "order.docx", type: "", size: 10 }])).toBeNull();
    expect(checkUploads("task", [{ name: "a.png", type: "image/png", size: 3 * 1024 * 1024 }], { count: 1, bytes: 3 * 1024 * 1024 })).toMatchObject({ kind: "tooBigTogether" });
  });
});
