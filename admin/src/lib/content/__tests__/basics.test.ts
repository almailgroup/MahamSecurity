import { describe, expect, it } from "vitest";

import {
  ALL_ROLES,
  audienceFromUserType,
  audienceFromWord,
  audienceUserType,
  companyAudienceMissing,
  readRoleChoices,
  roleCodesFromList,
  roleNames,
} from "../audience";
import { checkCms, cmsPage, cmsTextLength, readCms, writtenLangs } from "../cms";
import { checkNewFiles, cleanFileName, fileType, formatSize, readStoredFiles, STORED_KEY, THUMBNAIL_KEY } from "../files";
import { hasImage, isHtmlEmpty, normaliseEditorHtml, plainLength, plainText, summary } from "../html";
import { checkIncidentType, incidentFieldOf, toIncidentType } from "../incident-types";
import { cleanLangText, emptyLangText, isRtlLang, pickLang, readLangText } from "../languages";

const text = (en: string, ar = en, hi = en, ur = en) => ({ en, ar, hi, ur });

describe("languages", () => {
  it("reads the four languages and ignores anything else", () => {
    expect(readLangText({ en: "Hi", ar: "مرحبا", fr: "Salut", hi: 3 })).toEqual({ en: "Hi", ar: "مرحبا", hi: "", ur: "" });
    expect(readLangText("Old plain title")).toEqual({ ...emptyLangText(), en: "Old plain title" });
    expect(readLangText(null)).toEqual(emptyLangText());
  });

  it("picks the page language, then English, then the first filled one", () => {
    expect(pickLang(text("Hello", "مرحبا"), "ar")).toBe("مرحبا");
    expect(pickLang({ en: "Hello", ar: " ", hi: "", ur: "" }, "ar")).toBe("Hello");
    expect(pickLang({ en: "", ar: "", hi: "नमस्ते", ur: "" }, "en")).toBe("नमस्ते");
  });

  it("trims and cuts what the browser sent", () => {
    expect(cleanLangText({ en: "  long text  ", ar: 5 }, 6)).toEqual({ en: "long", ar: "", hi: "", ur: "" });
  });

  it("knows the right-to-left languages", () => {
    expect([isRtlLang("ar"), isRtlLang("ur"), isRtlLang("en"), isRtlLang("hi")]).toEqual([true, true, false, false]);
  });
});

describe("html measures", () => {
  it("counts the words people read, like the backend", () => {
    expect(plainText("<p>Hello&nbsp;<strong>world</strong></p><p>again</p>")).toBe("Hello world again");
    expect(plainLength("<p>&amp;</p>")).toBe(1);
    expect(isHtmlEmpty("<p></p>")).toBe(true);
    expect(isHtmlEmpty('<p><img src="https://x.test/a.png"></p>')).toBe(false);
    expect(hasImage('<img src="">')).toBe(false);
    expect(normaliseEditorHtml("<p></p>")).toBe("");
    expect(normaliseEditorHtml(" <p>x</p> ")).toBe("<p>x</p>");
  });

  it("shortens at a word for lists", () => {
    const long = `<p>${"word ".repeat(40)}</p>`;
    const short = summary(long, 30);
    expect(short.endsWith("…")).toBe(true);
    expect(short.length).toBeLessThanOrEqual(31);
  });
});

describe("audience", () => {
  it("maps account types both ways", () => {
    expect(audienceUserType("company")).toBe(3);
    expect(audienceUserType("guard")).toBe(5);
    expect(audienceFromUserType(6)).toBe("site_management");
    expect(audienceFromUserType("8")).toBe("site_supervisor");
    expect(audienceFromUserType(2)).toBeNull();
    expect(audienceFromWord("site")).toBe("site_supervisor");
    expect(audienceFromWord("GUARD")).toBe("guard");
  });

  it("reads role templates and turns list names back into codes", () => {
    const roles = readRoleChoices(
      [
        { roleCode: "HR", defaultName: "HR", status: 1 },
        { roleCode: "FINANCE", defaultName: "Finance", status: 1 },
        { roleCode: "FINANCE", defaultName: "Copy" },
        { defaultName: "No code" },
      ],
      "defaultName",
    );
    expect(roles.map((role) => role.code)).toEqual(["HR", "FINANCE"]);
    expect(roleCodesFromList(["Finance", "HR", "UNKNOWN"], roles)).toEqual(["FINANCE", "HR", "UNKNOWN"]);
    expect(roleCodesFromList(["all"], roles)).toEqual([ALL_ROLES]);
    expect(roleNames(["FINANCE", "X"], roles)).toEqual(["Finance", "X"]);
  });

  it("asks for owners or a role when the audience is companies", () => {
    expect(companyAudienceMissing({ audience: "company", owner: false, roles: [] })).toBe(true);
    expect(companyAudienceMissing({ audience: "company", owner: true, roles: [] })).toBe(false);
    expect(companyAudienceMissing({ audience: "guard", owner: false, roles: [] })).toBe(false);
  });
});

describe("attachments", () => {
  it("keeps the old panel's rules: 5 files, PNG/JPG/WebP/PDF, 5 MB", () => {
    const ok = { name: "a.pdf", type: "application/pdf", size: 1000 };
    expect(checkNewFiles(0, [ok])).toBeNull();
    expect(checkNewFiles(4, [ok, ok])).toBe("tooMany");
    expect(checkNewFiles(0, [{ name: "a.exe", type: "application/x-msdownload", size: 10 }])).toBe("wrongType");
    expect(checkNewFiles(0, [{ name: "a.png", type: "", size: 5 * 1024 * 1024 + 1 }])).toBe("tooBig");
    expect(fileType("photo.JPG", "")).toBe("image/jpeg");
  });

  it("accepts only the storage keys the backend makes", () => {
    expect(STORED_KEY.test("document/1765000000000_3b5d5c3712955042212316173ccf37be.pdf")).toBe(true);
    expect(STORED_KEY.test("profile/1765000000000_3b5d5c3712955042212316173ccf37be.pdf")).toBe(false);
    expect(STORED_KEY.test("document/../secret.pdf")).toBe(false);
    expect(THUMBNAIL_KEY.test("document/thumbnail/1765000000001_8c7dd922ad47494fc02c388e12c00eac.webp")).toBe(true);
  });

  it("reads saved documents and cleans names", () => {
    expect(
      readStoredFiles([{ name: "a.pdf", fileUrl: "document/1_a.pdf", fileType: "application/pdf", fileSize: 10 }, { name: "no key" }]),
    ).toEqual([{ key: "document/1_a.pdf", name: "a.pdf", type: "application/pdf", size: 10, thumbnail: "" }]);
    expect(cleanFileName("C:\\fakepath\\report\u0007.pdf")).toBe("report.pdf");
    expect(formatSize(2.5 * 1024 * 1024, (value) => String(value))).toEqual({ value: "2.5", unit: "mb" });
  });
});

describe("website pages", () => {
  it("reads all four languages and checks the server's rule", () => {
    const value = readCms({ en: { description: "<p>Hi</p>" }, ar: { description: '<img src="https://x.test/a.png">' } });
    expect(writtenLangs(value)).toBe(2);
    const errors = checkCms({ ...value, hi: "", ur: `<p>${"x".repeat(5001)}</p>` });
    expect(errors).toEqual({ "text.hi": "cms.errors.required", "text.ur": "cms.errors.tooLong" });
    expect(cmsTextLength("<p>a&nbsp;b</p>")).toBe(3);
    expect(cmsPage("terms")?.type).toBe(2);
    expect(cmsPage("about")).toBeNull();
  });
});

describe("incident types", () => {
  it("checks every language like the server", () => {
    expect(checkIncidentType(text("Fire", "حريق", "आग", "آگ"))).toEqual({});
    expect(checkIncidentType(text("F", "", "x".repeat(51), "Fire!"))).toEqual({
      "name.en": "incidentTypes.errors.short",
      "name.ar": "incidentTypes.errors.required",
      "name.hi": "incidentTypes.errors.long",
      "name.ur": "incidentTypes.errors.characters",
    });
    // The server's rule has no room for vowel signs: say that, not "letters only".
    expect(checkIncidentType(text("Theft", "سرقة", "चोरी", "چوری"))).toEqual({ "name.hi": "incidentTypes.errors.marks" });
    expect(incidentFieldOf("title.ar")).toBe("name.ar");
    expect(toIncidentType({ _id: "x", title: { en: "Fire" }, isActive: 2 }).active).toBe(false);
  });
});
