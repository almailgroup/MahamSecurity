import { describe, expect, it } from "vitest";

import {
  cleanSearch,
  escapeSearch,
  listHref,
  pageCount,
  readListState,
  readMeta,
  safeReturnPath,
  statusQuery,
} from "../list";

describe("list addresses", () => {
  it("reads filters from the address with safe defaults", () => {
    expect(readListState({})).toEqual({
      search: "",
      status: "",
      page: 1,
      limit: 10,
    });
    expect(
      readListState({
        search: "  Al   Noor ",
        status: "off",
        page: "3",
        limit: "25",
      }),
    ).toEqual({
      search: "Al Noor",
      status: "off",
      page: 3,
      limit: 25,
    });
    expect(readListState({ status: "maybe", page: "-2", limit: "1000" })).toEqual({
      search: "",
      status: "",
      page: 1,
      limit: 10,
    });
    expect(readListState({ search: ["a", "b"] }).search).toBe("a");
  });

  it("keeps addresses short", () => {
    expect(
      listHref("/en/companies", {
        search: "noor",
        status: "",
        page: 1,
        limit: 10,
      }),
    ).toBe("/en/companies?search=noor");
    expect(
      listHref("/en/companies", {
        search: "a b",
        page: 2,
        limit: 25,
        expired: true,
      }),
    ).toBe("/en/companies?search=a+b&page=2&limit=25&expired=1");
    expect(listHref("/en/companies", {})).toBe("/en/companies");
  });

  it("escapes searches for the server's pattern", () => {
    expect(escapeSearch("+965 (50)")).toBe("\\+965 \\(50\\)");
    expect(escapeSearch("a.b*c")).toBe("a\\.b\\*c");
    expect(cleanSearch("x".repeat(150))).toHaveLength(100);
  });

  it("maps status to the server's isActive", () => {
    expect(statusQuery("active")).toBe(1);
    expect(statusQuery("off")).toBe(2);
    expect(statusQuery("")).toBeUndefined();
  });

  it("reads paging meta, even when it is missing", () => {
    expect(readMeta({ total: 42, page: 2, limit: 10 }, { page: 1, limit: 10 }, 10)).toEqual({
      total: 42,
      page: 2,
      limit: 10,
    });
    expect(readMeta(undefined, { page: 1, limit: 10 }, 0)).toEqual({
      total: 0,
      page: 1,
      limit: 10,
    });
    expect(pageCount(42, 10)).toBe(5);
    expect(pageCount(0, 10)).toBe(1);
  });

  it("only returns to pages inside the area", () => {
    expect(safeReturnPath("/en/companies?status=off", "/en/companies")).toBe("/en/companies?status=off");
    expect(safeReturnPath("/en/companies/abc", "/en/companies")).toBe("/en/companies/abc");
    expect(safeReturnPath("https://evil.example", "/en/companies")).toBe("/en/companies");
    expect(safeReturnPath("/en/companiesX", "/en/companies")).toBe("/en/companies");
    expect(safeReturnPath("/en/companies//evil", "/en/companies")).toBe("/en/companies");
    expect(safeReturnPath(null, "/en/companies")).toBe("/en/companies");
  });
});
