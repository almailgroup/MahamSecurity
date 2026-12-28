import { describe, expect, it } from "vitest";

import { audienceSummary, audienceWho } from "@/components/content/audience-text";
import { canComms, commsAccess, commsMenus, commsPages, type CommsKey } from "@/config/company-comms";
import { findPanelPage, panelPages, visiblePanelMenu } from "@/config/company-panel";
import { getDictionary } from "@/i18n/dictionaries";
import { createTranslator } from "@/i18n/translate";
import { emptyLangText } from "@/lib/content/languages";
import { checkPost } from "@/lib/content/posts";
import { buildEmailBody, buildNotificationBody, checkEmail, checkNotification } from "@/lib/content/sends";
import { PENDING_TILES } from "@/lib/panel/dashboard";

import { companyKindWord, companyTargetPath } from "../notifications";
import { minutesAgo, readSosListFilters, sosSendSchema } from "../sos";
import {
  assignChoices,
  assignMode,
  assignTicketSchema,
  canCloseCompanyTicket,
  companyReplyBlock,
  companyTicketQuery,
  conversationHidden,
  createTicketSchema,
  holderOf,
  readTicketFilters,
  ticketFilterValues,
  ticketsFiltered,
  toCompanyTicket,
  toDefaultSite,
  type CompanyTicket,
  type TicketViewer,
} from "../tickets";

const owner = { userType: 3, permissions: [] as string[] };
const site = { userType: 6, permissions: [] as string[] };
const staff = (...permissions: string[]) => ({ userType: 4, permissions });
/** The practice Front desk role (mock/data/company-comms.mjs). */
const frontDesk = staff(
  "company_dashboard",
  "supervisor_support_ticket_list",
  "supervisor_support_ticket_view_chat",
  "company_send_notification_list",
  "news_create_list",
);

const SITE_ID = "67b300000000000000000001";
const OTHER_SITE = "67b300000000000000000002";
const ROLE_ID = "67c680000000000000000001";

function ticket(fields: Record<string, unknown> = {}): CompanyTicket {
  const value = toCompanyTicket({
    _id: "67c600000000000000000009",
    ticketNo: "ABS-5009",
    subject: "Salary missing one week",
    message: "Only six days are paid.",
    status: 1,
    reviewStatus: 0,
    userType: 5,
    createdAt: "2026-12-08T09:00:00.000Z",
    userData: { _id: "67b400000000000000000001", name: "Dil Bahadur Gurung", userType: 5 },
    assignToUserIds: [],
    canApprove: true,
    ...fields,
  });
  if (!value) throw new Error("no ticket");
  return value;
}

const viewer = (userType: number, more: Partial<TicketViewer> = {}): TicketViewer => ({
  id: userType === 6 ? SITE_ID : "67b000000000000000000001",
  userType,
  canChatManaged: true,
  canSendManaged: true,
  canCloseManaged: true,
  ...more,
});

describe("messages access", () => {
  it("lets the owner do everything except what only a site does", () => {
    for (const key of Object.keys(commsAccess) as CommsKey[]) {
      expect(canComms(owner, key)).toBe(key !== "sosSend");
    }
  });

  it("gives staff what their role allows, and never the owner's approval", () => {
    expect(canComms(frontDesk, "support")).toBe(true);
    expect(canComms(frontDesk, "supportManaged")).toBe(true);
    expect(canComms(frontDesk, "supportManagedChat")).toBe(true);
    expect(canComms(frontDesk, "supportManagedSend")).toBe(false);
    expect(canComms(frontDesk, "supportManagedClose")).toBe(false);
    expect(canComms(frontDesk, "supportAssign")).toBe(true);
    expect(canComms(frontDesk, "supportApprove")).toBe(false);
    expect(canComms(frontDesk, "sos")).toBe(false);
    expect(canComms(frontDesk, "sendNotification")).toBe(true);
    expect(canComms(frontDesk, "sendNotificationSend")).toBe(false);
    expect(canComms(frontDesk, "sendEmail")).toBe(false);
    expect(canComms(frontDesk, "newsManage")).toBe(true);
    expect(canComms(frontDesk, "newsAdd")).toBe(false);
    expect(canComms(frontDesk, "cms")).toBe(false);
    // Either email key opens the email page; listing needs its own key.
    expect(canComms(staff("company_send_email_add"), "sendEmail")).toBe(true);
    expect(canComms(staff("company_send_email_add"), "sendEmailList")).toBe(false);
    expect(canComms(staff("company_cms_page_view"), "cmsEdit")).toBe(false);
    expect(canComms(staff("company_cms_page_view", "company_cms_update"), "cmsEdit")).toBe(true);
  });

  it("keeps site management to its own site's messages", () => {
    expect(canComms(site, "support", "site")).toBe(true);
    expect(canComms(site, "sosSend", "site")).toBe(true);
    expect(canComms(site, "news", "site")).toBe(true);
    expect(canComms(site, "newsAdd", "site")).toBe(false);
    expect(canComms(site, "sendNotification", "site")).toBe(false);
    expect(canComms(site, "sendEmail", "site")).toBe(false);
    expect(canComms(site, "cms", "site")).toBe(false);
    expect(canComms(site, "supportApprove", "site")).toBe(false);
    // The wrong panel for the account type passes nothing.
    expect(canComms(site, "support", "company")).toBe(false);
    expect(canComms(owner, "support", "site")).toBe(false);
    expect(canComms({ userType: 1, permissions: [] }, "support")).toBe(false);
  });

  it("registers every page, and has no send or app pages in the Site panel", () => {
    for (const [id, page] of Object.entries(commsPages)) {
      expect(Object.keys(panelPages), id).toContain(id);
      expect(findPanelPage(page.path)).toBe(id);
    }
    const sitePaths = Object.values(commsPages)
      .filter((page) => page.panel === "site")
      .map((page) => page.path);
    expect(sitePaths.some((path) => /send|cms/.test(path))).toBe(false);
    expect(commsMenus.siteMessages.map((entry) => entry.id)).toEqual(["chat", "support", "sos", "news", "announcements"]);
  });

  it("hides the menu items a staff member's role cannot open", () => {
    const shown = visiblePanelMenu("company", frontDesk).flatMap((group) => group.items.map((entry) => entry.id));
    expect(shown).toEqual(expect.arrayContaining(["chat", "support", "news", "announcements", "send-notification"]));
    expect(shown).not.toContain("sos");
    expect(shown).not.toContain("send-email");
    expect(shown).not.toContain("cms");
  });

  it("opens the three ticket tiles' new-ticket page from the dashboard", () => {
    const tiles = PENDING_TILES.filter((tile) => ["employeeTickets", "siteTickets", "supervisorTickets"].includes(tile.id));
    expect(tiles).toHaveLength(3);
    for (const tile of tiles) expect(tile.newPath).toMatch(/^\/company\/support\?tab=ours&raised=(employee|site|supervisor)&review=pending$/);
  });
});

describe("support tickets", () => {
  it("says who holds a ticket now", () => {
    expect(holderOf(ticket({ status: 0 }))).toEqual({ kind: "closed" });
    expect(holderOf(ticket())).toEqual({ kind: "review" });
    expect(holderOf(ticket({ reviewStatus: 2 }))).toEqual({ kind: "company" });
    expect(holderOf(ticket({ reviewStatus: 1, assignType: 4, assignToRoleId: ROLE_ID, assignToRoleData: { roleName: "Front desk" } }))).toEqual({ kind: "role", name: "Front desk" });
    expect(holderOf(ticket({ reviewStatus: 1, assignType: 6, assignToSiteManagementId: SITE_ID, assignToSiteManagementData: { name: "Sharq Pearl Residence" } }))).toEqual({
      kind: "site",
      name: "Sharq Pearl Residence",
    });
    expect(holderOf(ticket({ reviewStatus: 1, assignType: 8, assignToSiteSupervisorId: "67b500000000000000000001", assignToSiteSupervisorData: { name: "Sunil" } }))).toEqual({
      kind: "supervisor",
      name: "Sunil",
    });
    // Tickets the company raised to Admin.
    expect(holderOf(ticket({ userType: 3 }))).toEqual({ kind: "open" });
    expect(holderOf(ticket({ userType: 4, status: 2 }))).toEqual({ kind: "answered" });
    expect(holderOf(ticket({ userType: 3, reviewStatus: 2 }))).toEqual({ kind: "admin" });
  });

  it("hides a managed conversation until the owner's review, and from staff without the key", () => {
    expect(conversationHidden(ticket(), viewer(3))).toBe("review");
    expect(conversationHidden(ticket({ reviewStatus: 1 }), viewer(3))).toBeNull();
    expect(conversationHidden(ticket({ reviewStatus: 1 }), viewer(4, { canChatManaged: false }))).toBe("noPermission");
    expect(conversationHidden(ticket(), viewer(6))).toBeNull();
    expect(conversationHidden(ticket({ userType: 3 }), viewer(4, { canChatManaged: false }))).toBeNull();
  });

  it("says why someone cannot reply", () => {
    expect(companyReplyBlock(ticket({ status: 0 }), viewer(3))).toBe("closed");
    expect(companyReplyBlock(ticket(), viewer(3))).toBeNull();
    expect(companyReplyBlock(ticket({ reviewStatus: 1, assignToRoleId: ROLE_ID }), viewer(3))).toBe("handedOver");
    expect(companyReplyBlock(ticket({ reviewStatus: 1 }), viewer(4, { canSendManaged: false }))).toBe("noPermission");
    expect(companyReplyBlock(ticket({ reviewStatus: 1, assignToSiteManagementId: SITE_ID }), viewer(6))).toBeNull();
    expect(companyReplyBlock(ticket({ reviewStatus: 1, assignToSiteManagementId: OTHER_SITE }), viewer(6))).toBe("noPermission");
    expect(companyReplyBlock(ticket({ userType: 6, userData: { _id: SITE_ID, name: "Sharq" } }), viewer(6))).toBeNull();
  });

  it("lets only the right people close managed tickets", () => {
    expect(canCloseCompanyTicket(ticket(), viewer(3))).toBe(true);
    expect(canCloseCompanyTicket(ticket({ reviewStatus: 1, assignToRoleId: ROLE_ID }), viewer(3))).toBe(false);
    expect(canCloseCompanyTicket(ticket({ userType: 3 }), viewer(3))).toBe(false);
    expect(canCloseCompanyTicket(ticket({ status: 0 }), viewer(3))).toBe(false);
    expect(canCloseCompanyTicket(ticket({ reviewStatus: 1 }), viewer(4, { canCloseManaged: false }))).toBe(false);
    expect(canCloseCompanyTicket(ticket({ reviewStatus: 1, assignToSiteManagementId: SITE_ID }), viewer(6))).toBe(true);
    expect(canCloseCompanyTicket(ticket({ userType: 6, userData: { _id: SITE_ID } }), viewer(6))).toBe(false);
  });

  it("offers approve to the owner and give-again on escalated tickets", () => {
    expect(assignChoices(5)).toEqual(["role", "supervisor", "site"]);
    expect(assignChoices(8)).toEqual(["role", "site"]);
    expect(assignChoices(6)).toEqual(["role"]);
    expect(assignMode(ticket(), 3)).toBe("approve");
    expect(assignMode(ticket(), 4)).toBeNull();
    expect(assignMode(ticket({ reviewStatus: 2 }), 4)).toBe("assign");
    expect(assignMode(ticket({ reviewStatus: 2, canApprove: false }), 3)).toBeNull();
    expect(assignMode(ticket({ reviewStatus: 1 }), 3)).toBeNull();
    expect(assignMode(ticket({ userType: 3 }), 3)).toBeNull();
  });

  it("reads the filters from the address and builds the list query", () => {
    const filters = readTicketFilters({ tab: "ours", raised: "site", review: "escalated", status: "open", from: "2026-12-20", to: "2026-12-01", search: "  gate  ", page: "2", limit: "25" }, "company");
    expect(filters).toMatchObject({ tab: "ours", raised: "site", review: "escalated", status: "open", from: "2026-12-01", to: "2026-12-20", search: "gate", page: 2, limit: 25 });
    expect(ticketsFiltered(filters)).toBe(true);
    expect(companyTicketQuery(filters)).toEqual({ status: 1, fromDate: "2026-12-01", toDate: "2026-12-20", userType: "6", reviewStatus: 2 });
    expect(ticketFilterValues(filters, "admin")).toMatchObject({ tab: "ours", raised: "site" });
    // Staff without the managed-ticket key only have Admin's tab; the "ours" filters are dropped.
    const limited = readTicketFilters({ tab: "ours", raised: "site" }, "company", false);
    expect(limited).toMatchObject({ tab: "admin", raised: "", review: "" });
    expect(companyTicketQuery(limited)).toMatchObject({ userType: "3,4" });
    expect(companyTicketQuery(readTicketFilters({}, "site"))).toMatchObject({ listScope: "own", userType: "6" });
    expect(companyTicketQuery(readTicketFilters({ tab: "supervisors" }, "site"))).toMatchObject({ listScope: "assigned", userType: "8" });
    expect(readTicketFilters({ tab: "nonsense", limit: "7" }, "site")).toMatchObject({ tab: "own", limit: 10 });
  });

  it("checks new tickets and hand-overs", () => {
    expect(createTicketSchema.safeParse({ subject: "طلب إجازة", message: "أحتاج إلى إجازة" }).success).toBe(true);
    const bad = createTicketSchema.safeParse({ subject: "12345", message: "hey" });
    expect(bad.success).toBe(false);
    expect(bad.error?.issues.map((issue) => issue.message)).toEqual(["companyComms.support.errors.subjectLetters", "companyComms.support.errors.messageShort"]);
    expect(assignTicketSchema.safeParse({ assignTo: "role", roleId: ROLE_ID, supervisor: "", site: "", notes: "" }).success).toBe(true);
    const missing = assignTicketSchema.safeParse({ assignTo: "supervisor", roleId: "", supervisor: "", site: "", notes: "x".repeat(501) });
    expect(missing.error?.issues.map((issue) => issue.message).sort()).toEqual(["companyComms.support.errors.notesLong", "companyComms.support.errors.supervisorRequired"]);
  });

  it("reads the ticket's site and the company's site supervisors", () => {
    expect(toDefaultSite({ _id: SITE_ID, name: "Sharq", supervisors: [{ _id: "67b500000000000000000001", name: "Sunil" }, { _id: "bad", name: "x" }] })).toEqual({
      site: { id: SITE_ID, name: "Sharq" },
      sites: [{ id: SITE_ID, name: "Sharq" }],
      supervisors: [{ id: "67b500000000000000000001", name: "Sunil" }],
    });
    expect(toDefaultSite(null)).toEqual({ site: null, sites: [], supervisors: [] });
  });
});

describe("notifications and SOS", () => {
  it("opens the matching panel page for a notification", () => {
    const ticketId = "67c600000000000000000009";
    const sosId = "67c620000000000000000001";
    expect(companyKindWord(27)).toBe("ticketAssigned");
    expect(companyKindWord(999)).toBe("generic");
    expect(companyTargetPath({ type: 27, ticketId, sosId: "" }, "company")).toBe(`/company/support/${ticketId}`);
    expect(companyTargetPath({ type: 1, ticketId: "", sosId }, "site")).toBe(`/site/sos/${sosId}`);
    expect(companyTargetPath({ type: 1, ticketId: "", sosId: "" }, "company")).toBe("/company/sos");
    expect(companyTargetPath({ type: 47, ticketId: "", sosId: "" }, "company")).toBe("/company/announcements");
    expect(companyTargetPath({ type: 48, ticketId: "", sosId: "" }, "company")).toBeNull();
    expect(companyTargetPath({ type: 999, ticketId: "", sosId: "" }, "company")).toBeNull();
  });

  it("checks the SOS message and reads the date filters", () => {
    expect(sosSendSchema.safeParse({ message: "" }).success).toBe(true);
    expect(sosSendSchema.safeParse({ message: "x" }).error?.issues[0]?.message).toBe("companyComms.sos.send.messageShort");
    expect(sosSendSchema.safeParse({ message: "x".repeat(256) }).error?.issues[0]?.message).toBe("companyComms.sos.send.messageLong");
    expect(readSosListFilters({ from: "2026-12-20", to: "2026-12-01", limit: "50" })).toEqual({ from: "2026-12-01", to: "2026-12-20", page: 1, limit: 50 });
    const now = Date.parse("2026-12-08T10:00:00.000Z");
    expect(minutesAgo("2026-12-08T09:58:30.000Z", now)).toBe(1);
    expect(minutesAgo("2026-12-06T09:58:30.000Z", now)).toBeNull();
    expect(minutesAgo("not a date", now)).toBeNull();
  });
});

describe("a company's news and sends", () => {
  const all = (text: string) => ({ en: text, ar: text, hi: text, ur: text });

  it("asks a company for its staff roles, and for the people it sends to", () => {
    const base = { owner: false, roles: [] as string[], title: all("Shift change"), text: all("From Sunday the shift starts earlier.") };
    expect(checkNotification({ ...base, audience: "company" }, "company")).toEqual({ owner: "companyComms.audience.rolesRequired" });
    expect(checkNotification({ ...base, audience: "guard", people: [] }, "company")).toEqual({ people: "companyComms.audience.peopleRequired.guard" });
    expect(checkNotification({ ...base, audience: "guard", people: ["67b400000000000000000001"] }, "company")).toEqual({});
    // Admin never picks people.
    expect(checkNotification({ ...base, audience: "guard" })).toEqual({});
    const email = { owner: false, roles: [] as string[], subject: all("Heat warning"), body: all("<p>Drink water every hour.</p>") };
    expect(checkEmail({ ...email, audience: "site_management", people: [] }, "company")).toEqual({ people: "companyComms.audience.peopleRequired.site_management" });
    expect(checkPost("news", { audience: "company", owner: false, roles: [], title: { ...emptyLangText(), en: "News" }, description: { ...emptyLangText(), en: "<p>Text</p>" } }, "company")).toEqual({
      owner: "companyComms.audience.rolesRequired",
    });
  });

  it("sends the chosen sites, site supervisors or employees, never the owners flag", () => {
    const values = { owner: true, roles: ["CEO"], title: all("Shift change"), text: all("From Sunday the shift starts earlier.") };
    expect(buildNotificationBody({ ...values, audience: "site_management", people: ["a"] }, "company")).toMatchObject({ targetType: "site_management", targetOwner: false, roleIds: [], siteIds: ["a"], guardIds: [] });
    expect(buildNotificationBody({ ...values, audience: "site_supervisor", people: ["b"] }, "company")).toMatchObject({ siteIds: ["b"], guardIds: [] });
    expect(buildNotificationBody({ ...values, audience: "guard", people: ["c"] }, "company")).toMatchObject({ siteIds: [], guardIds: ["c"] });
    expect(buildNotificationBody({ ...values, audience: "company", people: ["c"] }, "company")).toMatchObject({ targetOwner: false, roleIds: ["CEO"], siteIds: [], guardIds: [] });
    expect(buildEmailBody({ audience: "guard", owner: false, roles: [], people: ["c"], subject: all("Subject"), body: all("<p>Body text</p>") }, [], "company")).toMatchObject({ guardIds: ["c"] });
    // Admin's bodies stay as they were.
    expect(buildNotificationBody({ ...values, audience: "guard", people: ["c"] })).toMatchObject({ guardIds: [], targetOwner: false });
  });

  it("names a company's audience in its own words", () => {
    const { t } = createTranslator("en", getDictionary("en"));
    expect(audienceWho(t, "en-GB", "guard", false, [], "company", ["Dil Bahadur Gurung"])).toBe("this employee: Dil Bahadur Gurung");
    expect(audienceWho(t, "en-GB", "site_management", false, [], "company", ["Sharq", "Salmiya"])).toBe("these 2 sites: Sharq and Salmiya");
    expect(audienceWho(t, "en-GB", "guard", false, [], "company")).toBe("every employee of this company");
    expect(audienceWho(t, "en-GB", "company", false, ["HR", "Finance"], "company")).toBe("our staff with these roles: HR and Finance");
    expect(audienceWho(t, "en-GB", "company", false, ["all"], "company")).toBe("all our staff, in every role");
    expect(audienceSummary(t, "en-GB", "company", false, ["HR"], "company").detail).toBe("HR");
    // Admin's words are unchanged.
    expect(audienceWho(t, "en-GB", "company", true, ["HR"])).toBe(t("content.audience.who.ownersAndRoles", { roles: "HR" }));
  });
});
