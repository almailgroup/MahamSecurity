/**
 * Feedback (inventory-admin-comms §8): rows of GET /feedback/get-feedbacks, the four "From" views
 * and the Give feedback form (POST /feedback/add-feedback, every account but the platform owner).
 */
import { z } from "zod";

import { first, readListParams, type SearchParams } from "@/lib/team/list-params";

export const DESCRIPTION_MAX = 300;
export const ratings = [1, 2, 3, 4, 5] as const;
export const topics = [1, 2, 3, 4] as const;

/** The old four pages, by sender type. Company staff (4) and site supervisors (8) had no page; they join their group. */
export const feedbackViews = ["subAdmins", "companies", "sites", "guards"] as const;
export type FeedbackView = (typeof feedbackViews)[number];
export const viewUserTypes: Record<FeedbackView, string> = {
  subAdmins: "2",
  companies: "3,4",
  sites: "6,8",
  guards: "5",
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const str = (value: unknown) => (typeof value === "string" ? value : typeof value === "number" ? String(value) : "");

export type Feedback = {
  id: string;
  rating: number;
  topic: number;
  description: string;
  name: string;
  userType: number;
  createdAt: string;
};

export function toFeedback(value: unknown): Feedback | null {
  if (!isRecord(value)) return null;
  const id = str(value._id);
  if (!id) return null;
  const by = isRecord(value.createdBy) ? value.createdBy : {};
  const rating = Number(value.rating);
  const topic = Number(value.topic);
  return {
    id,
    rating: Number.isInteger(rating) && rating >= 1 && rating <= 5 ? rating : 0,
    topic: Number.isInteger(topic) && topic >= 1 && topic <= 4 ? topic : 4,
    description: str(value.description).trim(),
    name: str(by.name).trim(),
    userType: Number(value.createdByType) || Number(by.userType) || 0,
    createdAt: str(value.createdAt),
  };
}

export function toFeedbackList(value: unknown): Feedback[] {
  return (Array.isArray(value) ? value : []).map(toFeedback).filter((entry): entry is Feedback => entry !== null);
}

export type FeedbackFilters = { view: FeedbackView; topic: string; rating: string; search: string; page: number; limit: number };

export function readFeedbackFilters(params: SearchParams): FeedbackFilters {
  const { page, limit, search } = readListParams(params);
  const view = first(params.from);
  const topic = first(params.topic);
  const rating = first(params.rating);
  return {
    view: (feedbackViews as readonly string[]).includes(view) ? (view as FeedbackView) : "companies",
    topic: (topics as readonly number[]).includes(Number(topic)) ? topic : "",
    rating: (ratings as readonly number[]).includes(Number(rating)) ? rating : "",
    search,
    page,
    limit,
  };
}

export const giveFeedbackSchema = z.object({
  rating: z.number({ error: "feedback.errors.ratingRequired" }).int().min(1, "feedback.errors.ratingRequired").max(5, "feedback.errors.ratingRequired"),
  topic: z.number({ error: "feedback.errors.topicRequired" }).int().min(1, "feedback.errors.topicRequired").max(4, "feedback.errors.topicRequired"),
  description: z.string().trim().max(DESCRIPTION_MAX, "feedback.errors.descriptionLong"),
});
