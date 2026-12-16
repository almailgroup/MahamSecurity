import { describe, expect, it } from "vitest";

import { giveFeedbackSchema, readFeedbackFilters, toFeedback, toFeedbackList, viewUserTypes } from "../feedback";

describe("feedback", () => {
  it("reads rows and keeps ratings and topics in range", () => {
    const row = toFeedback({ _id: "f1", rating: 4, topic: 2, description: " Fast app ", createdBy: { name: " Gulf Shield ", userType: 3 }, createdAt: "2026-12-01" });
    expect(row).toEqual({ id: "f1", rating: 4, topic: 2, description: "Fast app", name: "Gulf Shield", userType: 3, createdAt: "2026-12-01" });
    expect(toFeedback({ _id: "f2", rating: 9, topic: 7 })).toMatchObject({ rating: 0, topic: 4 });
    expect(toFeedbackList([{ _id: "f3" }, "x", {}]).map((entry) => entry.id)).toEqual(["f3"]);
  });

  it("puts company staff with companies and site supervisors with sites", () => {
    expect(viewUserTypes).toEqual({ subAdmins: "2", companies: "3,4", sites: "6,8", guards: "5" });
  });

  it("reads filters from the address", () => {
    expect(readFeedbackFilters({ from: "guards", topic: "3", rating: "5" })).toMatchObject({ view: "guards", topic: "3", rating: "5", page: 1 });
    expect(readFeedbackFilters({ from: "x", topic: "9", rating: "0" })).toMatchObject({ view: "companies", topic: "", rating: "" });
  });

  it("checks the Give feedback form", () => {
    const first = (input: unknown) => giveFeedbackSchema.safeParse(input).error?.issues[0]?.message;
    expect(giveFeedbackSchema.safeParse({ rating: 5, topic: 1, description: "" }).success).toBe(true);
    expect(first({ rating: 0, topic: 1, description: "" })).toBe("feedback.errors.ratingRequired");
    expect(first({ rating: 3, topic: undefined, description: "" })).toBe("feedback.errors.topicRequired");
    expect(first({ rating: 3, topic: 1, description: "x".repeat(301) })).toBe("feedback.errors.descriptionLong");
  });
});
