import { describe, expect, it } from "vitest";

import { emptyLangText } from "../languages";
import { buildPostBody, checkPost, postStatusQuery, toPost, toTemplates } from "../posts";
import { buildEmailBody, buildNotificationBody, checkEmail, checkNotification, toSentEmail, toSentNotification } from "../sends";

const all = (value: string) => ({ en: value, ar: value, hi: value, ur: value });

describe("news, announcements and policies", () => {
  it("news needs English only; announcements and policies need all four languages", () => {
    const values = {
      audience: "guard" as const,
      owner: false,
      roles: [],
      title: { ...emptyLangText(), en: "Heat safety" },
      description: { ...emptyLangText(), en: "<p>Drink water</p>" },
    };
    expect(checkPost("news", values)).toEqual({});
    // An optional language that is started must be finished.
    expect(checkPost("news", { ...values, title: { ...values.title, ar: "سلامة" } })).toEqual({
      "description.ar": "content.errors.descriptionRequired",
    });
    expect(checkPost("news", { ...values, description: { ...values.description, hi: "<p>पानी पिएं</p>" } })).toEqual({
      "title.hi": "content.errors.titleRequired",
    });
    expect(checkPost("announcements", values)).toMatchObject({
      "title.ar": "content.errors.titleRequired",
      "description.ur": "content.errors.descriptionRequired",
    });
  });

  it("checks the server's limits and the company audience", () => {
    const errors = checkPost("policies", {
      audience: "company",
      owner: false,
      roles: [],
      title: { en: "A", ar: "x".repeat(256), hi: "Fine", ur: "Fine" },
      description: { en: "<p>a</p>", ar: "<p>ok</p>", hi: '<p><img src="https://x.test/a.png"></p>', ur: "<p>ok</p>" },
    });
    expect(errors).toEqual({
      owner: "content.errors.companyAudience",
      "title.en": "content.errors.titleShort",
      "title.ar": "content.errors.titleLong",
      "description.en": "content.errors.descriptionShort",
    });
    expect(checkPost("news", { ...all, audience: "", owner: false, roles: [], title: all("Hello"), description: all("<p>Hello</p>") }).audience).toBe(
      "content.errors.audienceRequired",
    );
  });

  it("builds the body the backend reads", () => {
    const values = { audience: "company" as const, owner: true, roles: ["all", "HR"], title: all(" Title "), description: all("<p>Text</p>") };
    const file = { key: "document/1_a.pdf", name: "a.pdf", type: "application/pdf", size: 12, thumbnail: "" };
    expect(buildPostBody("news", values, { files: [file] })).toEqual({
      title: all("Title"),
      description: all("<p>Text</p>"),
      targetType: 3,
      targetOwner: true,
      roleCodes: ["all"],
      document: [{ name: "a.pdf", type: "application/pdf", path: file.key, fileUrl: file.key, url: file.key, size: "12", thumbnail: "" }],
    });
    const policy = buildPostBody("policies", { ...values, audience: "guard", roles: [] }, { template: "6b4000000000000000000001" });
    expect(policy).toMatchObject({ targetType: 5, targetOwner: false, roleCodes: [], policyTemplate: "6b4000000000000000000001" });
    expect(policy).not.toHaveProperty("document");
    expect(buildPostBody("policies", values, { id: "x", template: "y" })).not.toHaveProperty("policyTemplate");
    expect(buildPostBody("announcements", values, { id: "6b2000000000000000000001" })).toMatchObject({ _id: "6b2000000000000000000001", document: [] });
  });

  it("reads list rows", () => {
    const post = toPost({
      _id: "1",
      title: all("T"),
      targetType: 8,
      status: 2,
      roleCodes: ["Finance"],
      createdBy: { name: "Fahad" },
      document: [{ name: "a", fileUrl: "document/1_a.png", fileType: "image/png" }],
      policyTemplate: { _id: "t", title: all("Template") },
    });
    expect(post).toMatchObject({ audience: "site_supervisor", active: false, createdBy: "Fahad", roles: ["Finance"] });
    expect(post.files).toHaveLength(1);
    expect(post.template?.id).toBe("t");
    expect(toTemplates([{ _id: "a", policyCode: "LEAVE", title: all("Leave") }, { title: "no id" }])).toHaveLength(1);
    expect([postStatusQuery("on"), postStatusQuery("off"), postStatusQuery("")]).toEqual([1, 2, undefined]);
  });
});

describe("notifications and emails", () => {
  it("checks the notification limits in every language", () => {
    const errors = checkNotification({
      audience: "guard",
      owner: false,
      roles: [],
      title: { en: "Hi", ar: "x".repeat(101), hi: "Hello there", ur: "Hello there" },
      text: { en: "Too short", ar: "This is long enough", hi: "", ur: "x".repeat(501) },
    });
    expect(errors).toEqual({
      "title.en": "sends.errors.notificationTitleShort",
      "title.ar": "sends.errors.notificationTitleLong",
      "text.en": "sends.errors.notificationTextShort",
      "text.hi": "sends.errors.messageRequired",
      "text.ur": "sends.errors.notificationTextLong",
    });
  });

  it("checks the email limits on text and HTML", () => {
    const errors = checkEmail({
      audience: "company",
      owner: false,
      roles: ["HR"],
      subject: all("Monthly update"),
      body: { en: "<p>short</p>", ar: `<p>${"x".repeat(5001)}</p>`, hi: `<p>${"<strong>y</strong>".repeat(3000)}</p>`, ur: "<p>Long enough text</p>" },
    });
    expect(errors).toEqual({
      "body.en": "sends.errors.emailTextShort",
      "body.ar": "sends.errors.emailTextLong",
      "body.hi": "sends.errors.emailHtmlLong",
    });
  });

  it("builds the bodies the backend reads", () => {
    const audience = { audience: "company" as const, owner: true, roles: ["CEO"] };
    expect(buildNotificationBody({ ...audience, title: all(" Title here "), text: all("Message text") })).toEqual({
      contents: { en: { title: "Title here", description: "Message text" }, ar: { title: "Title here", description: "Message text" }, hi: { title: "Title here", description: "Message text" }, ur: { title: "Title here", description: "Message text" } },
      targetType: "company",
      targetOwner: true,
      roleIds: ["CEO"],
      siteIds: [],
      guardIds: [],
    });
    const email = buildEmailBody({ audience: "guard", owner: true, roles: ["CEO"], subject: all("Subject"), body: all("<p>Body</p>") }, [
      { key: "document/1_a.pdf", name: "a.pdf", type: "application/pdf", size: 10, thumbnail: "" },
    ]);
    expect(email).toMatchObject({ targetType: "guard", targetOwner: false, roleIds: [], attachments: [{ path: "document/1_a.pdf", fileName: "a.pdf", mimeType: "application/pdf", size: 10 }] });
  });

  it("reads history rows, with the owner and 'everyone' targets", () => {
    const sent = toSentNotification({
      _id: "n1",
      contents: { en: { title: "Hello", description: "World" } },
      targetType: "site",
      recipientCount: 4,
      selectedTargets: [{ id: "__all_sites__", name: "All" }],
    });
    expect(sent).toMatchObject({ audience: "site_supervisor", recipients: 4, targets: { owner: false, everyone: true, names: [] } });
    const email = toSentEmail({
      _id: "e1",
      subject: "Old subject",
      targetType: "company",
      selectedTargets: [{ id: "__company_owner__", name: "Company Owner" }, { id: "HR", name: "HR" }],
      sentCount: 3,
      skippedCount: 1,
      failedCount: "x",
    });
    expect(email).toMatchObject({ sent: 3, skipped: 1, failed: 0, targets: { owner: true, names: ["HR"] } });
    expect(email.subject.en).toBe("Old subject");
  });
});
