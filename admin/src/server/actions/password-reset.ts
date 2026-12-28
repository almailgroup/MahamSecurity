"use server";

import { redirect } from "next/navigation";

import { ok, type ActionResult } from "@/lib/action-result";
import { isCode } from "@/lib/codes";
import { IDENTITY_PROBLEM_KEYS, needsCountryCode, parseIdentity } from "@/lib/identity";

import { actionContext, failFields, failWith, record, text } from "../action-helpers";
import { publicApi } from "../api/client";
import { newPasswordProblems } from "../passwords";
import { deleteSealedCookie, readSealedCookie, writeSealedCookie } from "../session/store";

/**
 * Forgot password: identify → 4-digit code → new password. The backend's token lives in a sealed
 * httpOnly cookie (never in the address, unlike the old portal), together with the step.
 * Every account type uses it (one sign-in for all panels), so no `loginUserType` is sent: the
 * backend checks it only when it is given.
 */
export type ResetProgress = {
  type: 1 | 2;
  /** Where the code went (email address or mobile number). */
  contact: string;
  token: string;
  stage: "code" | "password";
  /** When the last code was sent (ms). A new one can be asked for after 60 seconds. */
  sentAt: number;
};

const RESET_SECONDS = 15 * 60;
const RESEND_AFTER_MS = 60_000;

const contactBody = (progress: Pick<ResetProgress, "type" | "contact">) =>
  progress.type === 2 ? { type: 2, email: progress.contact } : { type: 1, mobile: progress.contact };

export async function startPasswordReset(input: unknown): Promise<ActionResult> {
  const { lang, t } = await actionContext();
  const values = record(input);
  const typed = text(values.identity, 254);
  const parsed = parseIdentity(typed, text(values.dial, 4));
  if (!parsed.ok) {
    const field = parsed.problem === "country" && needsCountryCode(typed) ? "dial" : "identity";
    return failFields({ [field]: t(IDENTITY_PROBLEM_KEYS[parsed.problem]) });
  }
  const progress: Pick<ResetProgress, "type" | "contact"> =
    parsed.identity.type === 2
      ? { type: 2, contact: parsed.identity.email }
      : { type: 1, contact: parsed.identity.mobile };

  const result = await publicApi<{ token?: unknown }>("/user/auth/forgot-password", {
    method: "POST",
    lang,
    body: contactBody(progress),
  });
  if (!result.ok) return result;
  if (typeof result.data?.token !== "string") return { ok: false, error: { kind: "network" } };
  await writeSealedCookie<ResetProgress>(
    "reset",
    { ...progress, token: result.data.token, stage: "code", sentAt: Date.now() },
    RESET_SECONDS,
  );
  redirect(`/${lang}/forgot-password/code`);
}

export async function checkResetCode(input: unknown): Promise<ActionResult> {
  const { lang, t } = await actionContext();
  const progress = await readSealedCookie<ResetProgress>("reset");
  if (!progress || progress.stage !== "code") return failWith(t("auth.forgot.expired"));
  const code = text(record(input).code, 4);
  if (!isCode(code, 4)) return failFields({ code: t("auth.errors.code4") });

  const result = await publicApi<{ token?: unknown }>("/user/auth/verify-otp", {
    method: "POST",
    lang,
    body: { otp: code, token: progress.token, verifyType: 1, type: progress.type },
  });
  if (!result.ok) return result;
  if (typeof result.data?.token !== "string") return { ok: false, error: { kind: "network" } };
  await writeSealedCookie<ResetProgress>(
    "reset",
    { ...progress, token: result.data.token, stage: "password" },
    RESET_SECONDS,
  );
  redirect(`/${lang}/forgot-password/new-password`);
}

/** "Send a new code", allowed 60 seconds after the last one. Answers when it was sent. */
export async function sendNewResetCode(): Promise<ActionResult<{ sentAt: number }>> {
  const { lang, t } = await actionContext();
  const progress = await readSealedCookie<ResetProgress>("reset");
  if (!progress || progress.stage !== "code") return failWith(t("auth.forgot.expired"));
  if (Date.now() - progress.sentAt < RESEND_AFTER_MS) return ok({ sentAt: progress.sentAt });

  const result = await publicApi<{ token?: unknown }>("/user/auth/resend-otp", {
    method: "POST",
    lang,
    body: { preToken: progress.token, type: progress.type },
  });
  if (!result.ok) return result;
  if (typeof result.data?.token !== "string") return { ok: false, error: { kind: "network" } };
  const sentAt = Date.now();
  await writeSealedCookie<ResetProgress>("reset", { ...progress, token: result.data.token, sentAt }, RESET_SECONDS);
  return ok({ sentAt }, t("auth.forgot.resent", { contact: progress.contact }));
}

export async function saveNewPassword(input: unknown): Promise<ActionResult> {
  const { lang, t } = await actionContext();
  const progress = await readSealedCookie<ResetProgress>("reset");
  if (!progress || progress.stage !== "password") return failWith(t("auth.forgot.expired"));
  const values = record(input);
  const newPassword = text(values.newPassword, 100);
  const confirmPassword = text(values.confirmPassword, 100);
  const problems = newPasswordProblems(t, { newPassword, confirmPassword });
  if (problems) return failFields(problems);

  const result = await publicApi("/user/auth/reset-password", {
    method: "POST",
    lang,
    body: {
      password: newPassword,
      confirmPassword,
      token: progress.token,
      type: progress.type,
    },
  });
  if (!result.ok) {
    // The backend names the password field "password"; the form calls it "newPassword".
    if (result.error.kind === "fields" && result.error.fields.password) {
      const { password, ...rest } = result.error.fields;
      return failFields({ ...rest, newPassword: password });
    }
    return result;
  }
  await deleteSealedCookie("reset");
  redirect(`/${lang}/login?reason=reset`);
}

/** "Use a different email or mobile" and the way out of an expired reset. */
export async function restartPasswordReset(): Promise<never> {
  const { lang } = await actionContext();
  await deleteSealedCookie("reset");
  redirect(`/${lang}/forgot-password`);
}
