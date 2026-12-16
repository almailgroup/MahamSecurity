import { describe, expect, it } from "vitest";

import { canAccess, UserType, type AccessRule } from "../access";
import { canGiveFeedback, feedbackAccess, notesAccess, sosAccess, supportAccess } from "../comms-access";

/** The server's route rules (inventory-admin-comms), key for key. The platform owner passes all of them. */
const serverRules: Array<[name: string, rule: AccessRule, keys: string[]]> = [
  ["GET /support/list-ticket", supportAccess.list, ["admin_support_ticket_list"]],
  ["GET /support/chat-list", supportAccess.chat, ["admin_support_ticket_list", "admin_support_ticket_view_chat"]],
  ["POST /support/send-message", supportAccess.send, ["admin_support_ticket_list", "admin_support_ticket_view_chat", "admin_support_ticket_send_message"]],
  ["DELETE /support/close-ticket", supportAccess.close, ["admin_support_ticket_list", "admin_support_ticket_view_chat", "admin_support_ticket_close"]],
  ["GET /sos/history", sosAccess.list, ["admin_sos_list"]],
  ["GET /feedback/get-feedbacks", feedbackAccess.list, ["feedback_list"]],
  ["Notes by companies, sites and guards", notesAccess.others, ["admin_employee_list_notes"]],
];

const subAdmin = (permissions: string[]) => ({ userType: UserType.SUB_ADMIN, permissions });

describe("support, SOS, notes and feedback rules", () => {
  it.each(serverRules)("%s needs exactly its keys", (_name, rule, keys) => {
    expect(canAccess({ userType: UserType.ADMIN, permissions: [] }, rule)).toBe(true);
    expect(canAccess(subAdmin(keys), rule)).toBe(true);
    for (const key of keys) {
      expect(canAccess(subAdmin(keys.filter((other) => other !== key)), rule)).toBe(false);
    }
  });

  it("lets only the platform owner assign tickets", () => {
    expect(canAccess({ userType: UserType.ADMIN, permissions: [] }, supportAccess.assign)).toBe(true);
    expect(canAccess(subAdmin(["admin_support_ticket_list", "admin_support_ticket_view_chat"]), supportAccess.assign)).toBe(false);
  });

  it("shows the team's notes to everyone", () => {
    expect(canAccess(subAdmin([]), notesAccess.team)).toBe(true);
  });

  it("offers Give feedback to sub admins only (the server refuses the owner)", () => {
    expect(canGiveFeedback({ userType: UserType.SUB_ADMIN })).toBe(true);
    expect(canGiveFeedback({ userType: UserType.ADMIN })).toBe(false);
  });
});
