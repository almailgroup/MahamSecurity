import { describe, expect, it } from "vitest";

import { capitalizeFirst } from "../text";

describe("capitalizeFirst", () => {
  it("upper-cases only the first letter", () => {
    expect(capitalizeFirst("read more", "en")).toBe("Read more");
    expect(capitalizeFirst("Save", "en")).toBe("Save");
    expect(capitalizeFirst("", "en")).toBe("");
  });

  it("follows the language's rules", () => {
    expect(capitalizeFirst("istanbul", "tr")).toBe("İstanbul");
  });

  it("leaves Arabic unchanged", () => {
    expect(capitalizeFirst("قراءة المزيد", "ar")).toBe("قراءة المزيد");
  });
});
