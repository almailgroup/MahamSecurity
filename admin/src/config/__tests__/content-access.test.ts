import { describe, expect, it } from "vitest";

import { canAccess, UserType } from "../access";
import {
  announcementAccess,
  cmsAccess,
  incidentTypeAccess,
  newsAccess,
  policyAccess,
  sendEmailAccess,
  sendNotificationAccess,
} from "../content-access";

const owner = { userType: UserType.ADMIN, permissions: [] };
const sub = (...permissions: string[]) => ({ userType: UserType.SUB_ADMIN, permissions });

describe("content access rules", () => {
  it("lets the platform owner do everything", () => {
    for (const rules of [newsAccess, announcementAccess, policyAccess, sendNotificationAccess, sendEmailAccess, cmsAccess, incidentTypeAccess]) {
      for (const rule of Object.values(rules)) expect(canAccess(owner, rule)).toBe(true);
    }
  });

  it("news buttons need the page key and their own key (the server's keys)", () => {
    expect(canAccess(sub("admin_news_create_list"), newsAccess.list)).toBe(true);
    expect(canAccess(sub("admin_news_create_list"), newsAccess.add)).toBe(false);
    expect(canAccess(sub("admin_news_create_list", "admin_add_news"), newsAccess.add)).toBe(true);
    expect(canAccess(sub("admin_add_news"), newsAccess.add)).toBe(false);
    expect(canAccess(sub("admin_news_create_list", "admin_status_news"), newsAccess.status)).toBe(true);
    expect(canAccess(sub("admin_announcement_create_list", "admin_delete_announcement"), announcementAccess.remove)).toBe(true);
  });

  it("policies: the page opens with any list key, the list needs admin_policy_List, status the server key", () => {
    expect(canAccess(sub("admin_policy_list"), policyAccess.page)).toBe(true);
    expect(canAccess(sub("admin_policy_list"), policyAccess.list)).toBe(false);
    expect(canAccess(sub("admin_policy_List"), policyAccess.list)).toBe(true);
    expect(canAccess(sub("admin_status_policy"), policyAccess.status)).toBe(false);
    expect(canAccess(sub("admin_policy_status"), policyAccess.status)).toBe(true);
  });

  it("sending needs the add keys; website pages need both keys to save", () => {
    expect(canAccess(sub("admin_send_notification_list"), sendNotificationAccess.send)).toBe(false);
    expect(canAccess(sub("admin_send_notification_list", "admin_send_notification_add"), sendNotificationAccess.send)).toBe(true);
    expect(canAccess(sub("admin_send_email_list", "admin_send_email_add"), sendEmailAccess.send)).toBe(true);
    expect(canAccess(sub("admin_cms_page_view"), cmsAccess.edit)).toBe(false);
    expect(canAccess(sub("admin_cms_page_view", "admin_cms_update"), cmsAccess.edit)).toBe(true);
    expect(canAccess(sub("admin_incident_type_list", "admin_incident_type_update"), incidentTypeAccess.edit)).toBe(true);
    expect(canAccess(sub("admin_incident_type_update"), incidentTypeAccess.edit)).toBe(false);
  });
});
