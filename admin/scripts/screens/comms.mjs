/**
 * Batch W5: support tickets, SOS alerts, notes, feedback, notifications and chat (practice data in
 * mock/data/comms.mjs, live updates from mock/sockets/). Desktop in English and Arabic, phone in English.
 */
const OWNER = "65f0a1b2c3d4e5f607182901";
const OPEN_TICKET = "67a100000000000000000001";
const CLOSED_TICKET = "67a100000000000000000009";
// Given to Noura's team (Operations desk): she may list it but not read its messages.
const NOURA_TICKET = "67a100000000000000000006";
const SOS = "67b100000000000000000002";
const chatWith = (id) => `c=${OWNER}_${id}`;
const AL_NOOR = "66c000000000000000000001";
const GULF_SHIELD = "66c000000000000000000002";
const KUWAIT_GUARDIAN = "66c000000000000000000003";
const STOPPED_COMPANY = "66c000000000000000000004";
const STAFF = "66d400000000000000000001";
const GROUP = "c=group_6803000000000000000000b2";

/** `YYYY-MM-DD` some days from now. */
const day = (days) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);

const click = (role, name) => async (page) => {
  await page.getByRole(role, { name }).first().click();
};

const openDialog = (button, dialog) => async (page) => {
  await page.getByRole("button", { name: button }).first().click();
  await page.getByRole("dialog", { name: dialog }).waitFor();
};

/** Opens a dialog and presses its main button with nothing filled in. */
const dialogErrors = (button, dialog, submit) => async (page) => {
  await openDialog(button, dialog)(page);
  await page.getByRole("dialog", { name: dialog }).getByRole("button", { name: submit }).click();
  await page.locator("dialog [aria-invalid=true]").first().waitFor();
};

const waitForText = (text) => async (page) => {
  await page.getByText(text).first().waitFor();
};

/** The chat inbox and, when one is open, its messages have loaded. */
const chatReady = (text) => async (page) => {
  // On a phone an open conversation hides the list.
  if (text) await page.getByText(text).filter({ visible: true }).first().waitFor();
  else await page.getByRole("list", { name: /Conversations|المحادثات/ }).waitFor();
  await page.waitForTimeout(400);
};

/** A new SOS alert arrives from the practice server while the list is open. */
const liveSos = async (page, { mockUrl }) => {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const { connected } = await fetch(`${mockUrl}/__mock-realtime/connected?user=${OWNER}`).then((response) => response.json());
    if (connected > 0) break;
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  await fetch(`${mockUrl}/__mock-realtime/sos`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message: "Fire alarm in the car park, guards are moving people out.", like: 1 }),
  });
  await page.getByRole("alert").filter({ hasText: "Fire alarm in the car park" }).waitFor();
};

const shots = [
  // Support tickets: list, filters, empty
  { name: "support-list-en-desktop", url: "/en/support", viewport: "desktop", signIn: "owner", fullPage: true },
  { name: "support-list-ar-desktop", url: "/ar/support", viewport: "desktop", signIn: "owner", fullPage: true },
  { name: "support-list-en-phone", url: "/en/support", viewport: "phone", signIn: "owner", fullPage: true },
  { name: "support-filters-en-desktop", url: "/en/support?who=staff&status=open", viewport: "desktop", signIn: "owner", fullPage: true },
  { name: "support-empty-en-desktop", url: "/en/support?search=zzzz", viewport: "desktop", signIn: "owner" },
  { name: "support-list-subadmin-en-desktop", url: "/en/support", viewport: "desktop", signIn: "subAdmin" },
  { name: "support-assign-errors-en-desktop", url: "/en/support?search=TKT-1004", viewport: "desktop", signIn: "owner", before: dialogErrors(/^Give to a team/, /to a team$/, "Give to team") },
  { name: "support-assign-ar-desktop", url: "/ar/support?search=TKT-1004", viewport: "desktop", signIn: "owner", before: openDialog(/^إسناد إلى فريق/, /فريق/) },

  // Ticket page: conversation, reply errors, closed, no chat rights, confirm close
  { name: "support-ticket-en-desktop", url: `/en/support/${OPEN_TICKET}`, viewport: "desktop", signIn: "owner", fullPage: true, before: waitForText("Any update?") },
  { name: "support-ticket-ar-desktop", url: `/ar/support/${OPEN_TICKET}`, viewport: "desktop", signIn: "owner", fullPage: true, before: waitForText("Any update?") },
  { name: "support-ticket-en-phone", url: `/en/support/${OPEN_TICKET}`, viewport: "phone", signIn: "owner", fullPage: true, before: waitForText("Any update?") },
  { name: "support-reply-errors-en-desktop", url: `/en/support/${OPEN_TICKET}`, viewport: "desktop", signIn: "owner", before: click("button", "Send reply") },
  { name: "support-ticket-closed-en-desktop", url: `/en/support/${CLOSED_TICKET}`, viewport: "desktop", signIn: "owner", fullPage: true },
  { name: "support-ticket-subadmin-en-desktop", url: `/en/support/${NOURA_TICKET}`, viewport: "desktop", signIn: "subAdmin", fullPage: true },
  { name: "support-confirm-close-en-desktop", url: `/en/support/${OPEN_TICKET}`, viewport: "desktop", signIn: "owner", before: openDialog("Close ticket", /^Close the ticket/) },
  { name: "support-confirm-close-en-phone", url: `/en/support/${OPEN_TICKET}`, viewport: "phone", signIn: "owner", before: openDialog("Close ticket", /^Close the ticket/) },

  // SOS alerts: list, dates, empty, live banner, details, reply errors
  { name: "sos-list-en-desktop", url: "/en/sos", viewport: "desktop", signIn: "owner", fullPage: true },
  { name: "sos-list-ar-desktop", url: "/ar/sos", viewport: "desktop", signIn: "owner", fullPage: true },
  { name: "sos-list-en-phone", url: "/en/sos", viewport: "phone", signIn: "owner", fullPage: true },
  { name: "sos-filters-en-desktop", url: `/en/sos?start=${day(-6)}&end=${day(-3)}`, viewport: "desktop", signIn: "owner", fullPage: true },
  { name: "sos-empty-en-desktop", url: "/en/sos?start=2020-01-01&end=2020-01-31", viewport: "desktop", signIn: "owner" },
  { name: "sos-live-en-desktop", url: "/en/sos", viewport: "desktop", signIn: "owner", before: liveSos },
  { name: "sos-live-en-phone", url: "/en/sos", viewport: "phone", signIn: "owner", before: liveSos },
  { name: "sos-details-en-desktop", url: `/en/sos/${SOS}`, viewport: "desktop", signIn: "owner", fullPage: true },
  { name: "sos-details-ar-desktop", url: `/ar/sos/${SOS}`, viewport: "desktop", signIn: "owner", fullPage: true },
  { name: "sos-details-en-phone", url: `/en/sos/${SOS}`, viewport: "phone", signIn: "owner", fullPage: true },
  { name: "sos-reply-errors-en-desktop", url: `/en/sos/${SOS}`, viewport: "desktop", signIn: "owner", fullPage: true, before: click("button", "Send reply") },

  // Notes: views, empty, note, form errors, confirm delete
  { name: "notes-list-en-desktop", url: "/en/notes", viewport: "desktop", signIn: "owner", fullPage: true },
  { name: "notes-list-ar-desktop", url: "/ar/notes", viewport: "desktop", signIn: "owner", fullPage: true },
  { name: "notes-list-en-phone", url: "/en/notes", viewport: "phone", signIn: "owner", fullPage: true },
  { name: "notes-employees-en-desktop", url: "/en/notes?by=employees", viewport: "desktop", signIn: "owner", fullPage: true },
  { name: "notes-filters-en-desktop", url: "/en/notes?by=companies&search=patrol", viewport: "desktop", signIn: "owner", fullPage: true },
  { name: "notes-empty-en-desktop", url: "/en/notes?search=zzzz", viewport: "desktop", signIn: "owner" },
  { name: "notes-subadmin-en-desktop", url: "/en/notes", viewport: "desktop", signIn: "subAdmin" },
  { name: "notes-view-en-desktop", url: "/en/notes", viewport: "desktop", signIn: "owner", before: openDialog(/^Open/, /ملاحظات اجتماع/) },
  { name: "notes-form-errors-en-desktop", url: "/en/notes", viewport: "desktop", signIn: "owner", before: dialogErrors("Add note", "Add a note", "Add note") },
  { name: "notes-form-errors-ar-desktop", url: "/ar/notes", viewport: "desktop", signIn: "owner", before: dialogErrors("إضافة ملاحظة", "إضافة ملاحظة", "إضافة الملاحظة") },
  { name: "notes-form-errors-en-phone", url: "/en/notes", viewport: "phone", signIn: "owner", before: dialogErrors("Add note", "Add a note", "Add note") },
  {
    name: "notes-confirm-delete-en-desktop",
    url: "/en/notes?search=Night patrol checklist for Salmiya Corniche — 3",
    viewport: "desktop",
    signIn: "owner",
    async before(page) {
      await page.getByRole("button", { name: /^Open/ }).first().click();
      await page.getByRole("button", { name: "Delete note" }).click();
      await page.getByRole("dialog", { name: /^Delete the note/ }).waitFor();
    },
  },

  // Feedback: views, filters, empty, one feedback, Give feedback (sub admins)
  { name: "feedback-list-en-desktop", url: "/en/feedback", viewport: "desktop", signIn: "owner", fullPage: true },
  { name: "feedback-list-ar-desktop", url: "/ar/feedback", viewport: "desktop", signIn: "owner", fullPage: true },
  { name: "feedback-list-en-phone", url: "/en/feedback", viewport: "phone", signIn: "owner", fullPage: true },
  { name: "feedback-filters-en-desktop", url: "/en/feedback?from=guards&rating=5", viewport: "desktop", signIn: "owner", fullPage: true },
  { name: "feedback-empty-en-desktop", url: "/en/feedback?from=sites&search=zzzz", viewport: "desktop", signIn: "owner" },
  { name: "feedback-view-en-desktop", url: "/en/feedback", viewport: "desktop", signIn: "owner", before: openDialog("View", /^Feedback from/) },
  {
    name: "feedback-give-errors-en-desktop",
    url: "/en/dashboard",
    viewport: "desktop",
    signIn: "subAdmin",
    async before(page) {
      await page.getByRole("button", { name: /Noura/ }).click();
      await page.getByRole("button", { name: "Give feedback" }).click();
      const dialog = page.getByRole("dialog", { name: "Give feedback" });
      await dialog.getByRole("button", { name: "Send feedback" }).click();
      await dialog.getByText("Choose how you feel.").waitFor();
    },
  },

  // Notifications: list, empty, confirm delete one and all
  { name: "notifications-en-desktop", url: "/en/notifications", viewport: "desktop", signIn: "owner", fullPage: true },
  { name: "notifications-ar-desktop", url: "/ar/notifications", viewport: "desktop", signIn: "owner", fullPage: true },
  { name: "notifications-en-phone", url: "/en/notifications", viewport: "phone", signIn: "owner", fullPage: true },
  { name: "notifications-empty-en-desktop", url: "/en/notifications", viewport: "desktop", signIn: "noAccess" },
  { name: "notifications-confirm-delete-en-desktop", url: "/en/notifications", viewport: "desktop", signIn: "owner", before: openDialog(/^Delete: /, /^Delete the notification/) },
  { name: "notifications-confirm-delete-all-en-desktop", url: "/en/notifications", viewport: "desktop", signIn: "owner", before: openDialog("Delete all", "Delete all your notifications?") },
  { name: "notifications-confirm-delete-all-en-phone", url: "/en/notifications", viewport: "phone", signIn: "owner", before: openDialog("Delete all", "Delete all your notifications?") },

  // Chat: inbox, conversations, files, staff, stopped, group, dialogs
  { name: "chat-inbox-en-desktop", url: "/en/chat", viewport: "desktop", signIn: "owner", before: chatReady() },
  { name: "chat-inbox-ar-desktop", url: "/ar/chat", viewport: "desktop", signIn: "owner", before: chatReady() },
  { name: "chat-inbox-en-phone", url: "/en/chat", viewport: "phone", signIn: "owner", fullPage: true, before: chatReady() },
  { name: "chat-unread-en-desktop", url: "/en/chat", viewport: "desktop", signIn: "owner", before: async (page) => (await chatReady()(page), await page.getByRole("radio", { name: "Unread" }).check({ force: true })) },
  {
    name: "chat-search-empty-en-desktop",
    url: "/en/chat",
    viewport: "desktop",
    signIn: "owner",
    async before(page) {
      await chatReady()(page);
      await page.getByRole("searchbox", { name: "Search conversations" }).fill("zzzz");
      await page.getByText("No conversations match").waitFor();
    },
  },
  { name: "chat-conversation-en-desktop", url: `/en/chat?${chatWith(AL_NOOR)}`, viewport: "desktop", signIn: "owner", before: chatReady("Here is the photo of the new gate post.") },
  { name: "chat-conversation-ar-desktop", url: `/ar/chat?${chatWith(GULF_SHIELD)}`, viewport: "desktop", signIn: "owner", before: chatReady("Your extension is approved") },
  { name: "chat-conversation-en-phone", url: `/en/chat?${chatWith(GULF_SHIELD)}`, viewport: "phone", signIn: "owner", before: chatReady("Your extension is approved") },
  { name: "chat-files-en-desktop", url: `/en/chat?${chatWith(KUWAIT_GUARDIAN)}`, viewport: "desktop", signIn: "owner", before: chatReady("Shared location") },
  { name: "chat-staff-en-desktop", url: `/en/chat?${chatWith(STAFF)}`, viewport: "desktop", signIn: "owner", before: chatReady("does not let admins reply") },
  { name: "chat-staff-en-phone", url: `/en/chat?${chatWith(STAFF)}`, viewport: "phone", signIn: "owner", before: chatReady("does not let admins reply") },
  { name: "chat-stopped-en-desktop", url: `/en/chat?${chatWith(STOPPED_COMPANY)}`, viewport: "desktop", signIn: "owner", before: chatReady("deactivated") },
  { name: "chat-group-en-desktop", url: `/en/chat?${GROUP}`, viewport: "desktop", signIn: "owner", before: chatReady("Update: the vehicle left.") },
  {
    name: "chat-message-options-en-desktop",
    url: `/en/chat?${chatWith(GULF_SHIELD)}`,
    viewport: "desktop",
    signIn: "owner",
    async before(page) {
      await chatReady("Your extension is approved")(page);
      const mine = page.getByRole("log").getByRole("listitem").filter({ hasText: "Your extension is approved" });
      await mine.getByRole("button", { name: "Options" }).click();
      await mine.getByRole("button", { name: "Edit" }).waitFor();
    },
  },
  {
    name: "chat-options-en-desktop",
    url: `/en/chat?${GROUP}`,
    viewport: "desktop",
    signIn: "owner",
    async before(page) {
      await chatReady("Update: the vehicle left.")(page);
      await page.getByRole("button", { name: "Chat options" }).click();
    },
  },
  {
    name: "chat-confirm-clear-en-desktop",
    url: `/en/chat?${chatWith(AL_NOOR)}`,
    viewport: "desktop",
    signIn: "owner",
    async before(page) {
      await chatReady("Here is the photo of the new gate post.")(page);
      await page.getByRole("button", { name: "Chat options" }).click();
      await page.getByRole("button", { name: "Clear chat" }).click();
      await page.getByRole("dialog", { name: /^Clear the chat/ }).waitFor();
    },
  },
  {
    name: "chat-members-en-desktop",
    url: `/en/chat?${GROUP}`,
    viewport: "desktop",
    signIn: "owner",
    async before(page) {
      await chatReady("Update: the vehicle left.")(page);
      await page.getByRole("button", { name: "Chat options" }).click();
      await page.getByRole("button", { name: "Members" }).click();
      await page.getByRole("dialog", { name: /^Members of/ }).getByText("Group creator").waitFor();
    },
  },
  { name: "chat-contacts-en-desktop", url: "/en/chat", viewport: "desktop", signIn: "owner", before: async (page) => (await chatReady()(page), await openDialog("New chat", "New chat")(page), await page.getByRole("button", { name: /^Message / }).first().waitFor()) },
  { name: "chat-group-errors-en-desktop", url: "/en/chat", viewport: "desktop", signIn: "owner", before: async (page) => (await chatReady()(page), await dialogErrors("New group", "New group", "Create group")(page)) },
  { name: "chat-group-errors-ar-desktop", url: "/ar/chat", viewport: "desktop", signIn: "owner", before: async (page) => (await chatReady()(page), await dialogErrors("مجموعة جديدة", "مجموعة جديدة", "إنشاء المجموعة")(page)) },
  { name: "chat-group-errors-en-phone", url: "/en/chat", viewport: "phone", signIn: "owner", before: async (page) => (await chatReady()(page), await dialogErrors("New group", "New group", "Create group")(page)) },
];

export default shots;
