import { describe, expect, it } from "vitest";

import { isolate } from "../bidi";

describe("isolate", () => {
  it("wraps text that runs the other way from the page", () => {
    expect(isolate("Night shift", "ar")).toBe("⁨Night shift⁩");
    expect(isolate("مجموعة الجهراء", "en")).toBe("⁨مجموعة الجهراء⁩");
  });

  it("leaves text in the page's direction, digits and empty text alone", () => {
    expect(isolate("Night shift", "en")).toBe("Night shift");
    expect(isolate("مجموعة الجهراء", "ar")).toBe("مجموعة الجهراء");
    expect(isolate("TKT-1001", "en")).toBe("TKT-1001");
    expect(isolate("1001", "ar")).toBe("1001");
    expect(isolate("", "ar")).toBe("");
  });
});
