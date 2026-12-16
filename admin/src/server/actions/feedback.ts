"use server";

import { canGiveFeedback } from "@/config/comms-access";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { giveFeedbackSchema } from "@/lib/feedback/feedback";

import { actionContext, failFields, record, text } from "../action-helpers";
import { actionApi } from "../api/client";
import { viewerOf } from "../auth";
import { readSessionUncached } from "../session/store";
import { fieldMessages } from "../team-access";

/** POST /feedback/add-feedback: a sub admin's rating, topic and comment (the platform owner cannot send any). */
export async function giveFeedback(input: unknown): Promise<ActionResult> {
  const { lang, t } = await actionContext();
  const session = await readSessionUncached();
  if (!session) return fail({ kind: "signedOut" });
  if (!canGiveFeedback(viewerOf(session))) return fail({ kind: "permission" });
  const values = record(input);
  const checked = giveFeedbackSchema.safeParse({
    rating: Number(values.rating) || 0,
    topic: Number(values.topic) || 0,
    description: text(values.description, 1000),
  });
  if (!checked.success) return failFields(fieldMessages(checked.error.issues, t));
  const body = {
    rating: checked.data.rating,
    topic: checked.data.topic,
    ...(checked.data.description ? { description: checked.data.description } : {}),
  };
  const result = await actionApi("/feedback/add-feedback", { method: "POST", lang, body }, session);
  if (!result.ok) return fail(result.error);
  return ok(null, t("feedback.give.sent"));
}
