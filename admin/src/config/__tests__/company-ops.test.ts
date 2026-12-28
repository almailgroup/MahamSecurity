import { describe, expect, it } from "vitest";

import { findPanelPage, panelPages, visiblePanelMenu } from "../company-panel";
import { canOps, opsAccess, opsPages, type OpsKey } from "../company-ops";
import { pendingTiles } from "../../lib/panel/dashboard";

const owner = { userType: 3, permissions: [] };
const site = { userType: 6, permissions: [] };
const staff = (...permissions: string[]) => ({ userType: 4, permissions });
const incidentDesk = staff("company_dashboard", "incident_report_list", "incident_report_add_edit_responce", "visitor_list");

describe("operations access", () => {
  it("lets the owner do everything the company can do, but not what only a site does", () => {
    for (const key of Object.keys(opsAccess) as OpsKey[]) {
      expect(canOps(owner, key)).toBe(!["incidentFile", "deliveryHandle", "complaintFile"].includes(key));
    }
  });

  it("gives staff exactly what their role's keys allow", () => {
    expect(canOps(incidentDesk, "incidents")).toBe(true);
    expect(canOps(incidentDesk, "incidentRespond")).toBe(true);
    // The export has no check on the server: it is offered to those who may list.
    expect(canOps(incidentDesk, "incidentExport")).toBe(true);
    expect(canOps(incidentDesk, "incidentAssign")).toBe(false);
    expect(canOps(incidentDesk, "incidentHistory")).toBe(false);
    expect(canOps(incidentDesk, "visitors")).toBe(true);
    expect(canOps(incidentDesk, "visitorDelete")).toBe(false);
    expect(canOps(incidentDesk, "tasks")).toBe(false);
    // Task buttons the server leaves open follow the old portal's keys.
    expect(canOps(staff("task_main_list", "task_main_update"), "taskTurnOff")).toBe(true);
    expect(canOps(staff("task_main_list"), "taskTurnOff")).toBe(false);
    expect(canOps(staff("task_main_list", "task_scheduled_list"), "taskDecide")).toBe(true);
    expect(canOps(staff("employee_list_notes"), "notes")).toBe(true);
    expect(canOps(staff("asset_list", "asset_assign"), "assetAssign")).toBe(true);
    expect(canOps(staff("asset_assign"), "assetAssign")).toBe(false);
    // Only the owner approves complaints.
    expect(canOps(staff("complaint_list", "complaint_reply"), "complaintApprove")).toBe(false);
    expect(canOps(owner, "complaintApprove")).toBe(true);
  });

  it("lets site management read its lists and file what only sites file", () => {
    for (const key of ["incidents", "incidentFile", "visitors", "tasks", "notes", "deliveries", "deliveryHandle", "assets", "assetView", "complaints", "complaintFile"] as const) {
      expect(canOps(site, key, "site")).toBe(true);
    }
    for (const key of ["incidentAssign", "visitorDelete", "assetAdd", "assetAssign", "deliveryTypes", "complaintApprove"] as const) expect(canOps(site, key, "site")).toBe(false);
    expect(canOps(site, "incidents")).toBe(false);
    expect(canOps(owner, "incidents", "site")).toBe(false);
  });

  it("registers every page in the panel and shows the limited staff member only their pages", () => {
    for (const [id, page] of Object.entries(opsPages)) expect(findPanelPage(page.path)).toBe(id);
    expect(Object.keys(panelPages)).toEqual(expect.arrayContaining(["companyIncidents", "siteDeliveryNew", "companyAssetCategories"]));
    const items = visiblePanelMenu("company", incidentDesk).flatMap((group) => group.items.map((item) => item.id));
    expect(items).toEqual(expect.arrayContaining(["incidents", "visitors"]));
    expect(items).not.toContain("tasks");
    expect(items).not.toContain("complaints");
    const siteItems = visiblePanelMenu("site", site).flatMap((group) => group.items.map((item) => item.id));
    expect(siteItems).toEqual(expect.arrayContaining(["tasks", "incidents", "visitors", "deliveries", "assets", "notes", "complaints"]));
  });

  it("opens the complaint tiles on the new complaints page", () => {
    const tiles = pendingTiles(owner, {});
    expect(tiles.find((tile) => tile.id === "employeeComplaints")?.newPath).toBe("/company/complaints?filed=employee&review=pending");
    expect(tiles.find((tile) => tile.id === "siteComplaints")?.newPath).toBe("/company/complaints?filed=site&review=pending");
    expect(tiles.find((tile) => tile.id === "supervisorComplaints")?.newPath).toBe("/company/complaints?filed=supervisor&review=pending");
  });
});
