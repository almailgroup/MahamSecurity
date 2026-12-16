import { describe, expect, it } from "vitest";

import { noteSchema, ownView, readNoteFilters, toNote, toNotes } from "../notes";

describe("notes", () => {
  it("reads the writer by type and maps stored files", () => {
    const guard = toNote({
      _id: "n1",
      title: " Gate check ",
      description: "All clear",
      createdByType: 5,
      guardName: "Yousef Al Shammari",
      createdByName: "ignored",
      companyName: " Gulf Shield ",
      siteName: " Ahmadi depot ",
      createdBy: { _id: "g1" },
      document: [{ fileUrl: "document/17_report.pdf", fileType: "application/pdf", fileSize: "2048" }, { name: "no key" }],
      createdAt: "2026-12-01T08:00:00.000Z",
    });
    expect(guard).toMatchObject({
      title: "Gate check",
      writer: "Yousef Al Shammari",
      writerId: "g1",
      writerType: 5,
      company: "Gulf Shield",
      site: "Ahmadi depot",
      files: [{ name: "17_report.pdf", key: "document/17_report.pdf", type: "application/pdf", size: 2048 }],
    });

    const company = toNote({ _id: "n2", createdBy: { _id: "c1", name: "Gulf Shield", userType: 3 }, companyName: "Gulf Shield" });
    expect(company).toMatchObject({ writer: "Gulf Shield", writerType: 3, company: "" });

    const admin = toNote({ _id: "n3", createdBy: "a1", createdByType: 1, adminName: "Fahad" });
    expect(admin).toMatchObject({ writer: "Fahad", writerId: "a1" });

    expect(toNotes([{ title: "no id" }, null, { _id: "n4" }]).map((note) => note.id)).toEqual(["n4"]);
  });

  it("reads the view from the address and falls back", () => {
    expect(readNoteFilters({ by: "sites", search: " gate ", page: "2", limit: "25" }, "owner")).toMatchObject({ view: "sites", search: "gate", page: 2, limit: 25 });
    expect(readNoteFilters({ by: "hackers" }, "subAdmins").view).toBe("subAdmins");
    expect(ownView(2)).toBe("subAdmins");
    expect(ownView(1)).toBe("owner");
  });

  it("checks the note form", () => {
    const first = (input: unknown) => noteSchema.safeParse(input).error?.issues[0]?.message;
    const good = { title: "Gate check", description: "All clear at night", files: [] };
    expect(noteSchema.safeParse(good).success).toBe(true);
    expect(first({ ...good, title: "  " })).toBe("notes.errors.titleRequired");
    expect(first({ ...good, title: "A" })).toBe("notes.errors.titleShort");
    expect(first({ ...good, description: "abc" })).toBe("notes.errors.descriptionShort");
    expect(first({ ...good, description: "x".repeat(2001) })).toBe("notes.errors.descriptionLong");
    const file = { name: "a.pdf", key: "document/a.pdf", type: "application/pdf", size: 10 };
    expect(first({ ...good, files: Array.from({ length: 6 }, () => file) })).toBe("notes.errors.tooManyFiles");
  });
});
