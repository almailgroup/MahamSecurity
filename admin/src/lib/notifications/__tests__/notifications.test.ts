import { describe, expect, it } from "vitest";

import { kindWords, NotificationType, targetOf, toNotification, toNotifications } from "../notifications";

describe("notifications", () => {
  it("reads the text in the page language, falling back to English then the server message", () => {
    const broadcast = {
      _id: "n1",
      notificationType: 48,
      isRead: 0,
      sender: { name: " Fahad " },
      contents: { en: { title: "Heat alert", description: "Drink water" }, ar: { title: "تنبيه حرارة", description: "اشرب الماء" } },
    };
    expect(toNotification(broadcast, "ar")).toMatchObject({ title: "تنبيه حرارة", text: "اشرب الماء", sender: "Fahad", isRead: false });
    expect(toNotification({ ...broadcast, contents: { en: broadcast.contents.en } }, "ar")).toMatchObject({ title: "Heat alert" });

    const ticket = toNotification({ _id: "n2", notificationType: 11, isRead: true, message: "New reply", supportTicketDetails: { _id: "t1", subject: "Login" } }, "en");
    expect(ticket).toMatchObject({ title: "Login", text: "New reply", ticketId: "t1", isRead: true });

    const sos = toNotification({ _id: "n3", notificationType: 1, sosId: { _id: "s1" } }, "en");
    expect(sos?.sosId).toBe("s1");

    expect(toNotifications([{ notificationType: 1 }, { _id: "n4" }], "en").map((entry) => entry.id)).toEqual(["n4"]);
  });

  it("opens the right page for each kind", () => {
    const target = (type: number, ticketId = "", sosId = "") => targetOf({ type, ticketId, sosId });
    expect(target(NotificationType.SOS, "", "s1")).toEqual({ path: "/sos/s1", page: "sos" });
    expect(target(NotificationType.SOS_RESPONSE)).toEqual({ path: "/sos", page: "sos" });
    expect(target(NotificationType.TICKET_ESCALATED, "t1")).toEqual({ path: "/support/t1", page: "support" });
    expect(target(NotificationType.TICKET_CREATED)).toEqual({ path: "/support", page: "support" });
    expect(target(NotificationType.DELETE_REQUEST)?.page).toBe("deleteRequests");
    expect(target(NotificationType.ANNOUNCEMENT)?.path).toBe("/announcements");
    expect(target(NotificationType.POLICY)?.path).toBe("/policies");
    expect(target(NotificationType.BROADCAST)).toBeNull();
    expect(target(55)).toBeNull();
  });

  it("has a word for every kind", () => {
    for (const type of Object.values(NotificationType)) expect(kindWords[type]).toBeTruthy();
  });
});
