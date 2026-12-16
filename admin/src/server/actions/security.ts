"use server";

import { canAccess, featureAccess, pageAccess } from "@/config/access";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { isCode } from "@/lib/codes";

import { actionContext, failFields, record, text } from "../action-helpers";
import { actionApi } from "../api/client";
import { viewerOf } from "../auth";
import { newPasswordProblems } from "../passwords";
import { updateSessionUser } from "../session-update";
import { readSessionUncached } from "../session/store";

/** Your own password (POST /user/auth/change-password). Your other devices are signed out. */
export async function changeOwnPassword(input: unknown): Promise<ActionResult> {
  const { lang, t } = await actionContext();
  const session = await readSessionUncached();
  if (!session) return fail({ kind: "signedOut" });
  if (!canAccess(viewerOf(session), pageAccess.password)) return fail({ kind: "permission" });
  const values = record(input);
  const currentPassword = text(values.currentPassword, 100);
  const newPassword = text(values.newPassword, 100);
  const confirmPassword = text(values.confirmPassword, 100);
  const problems = {
    ...(currentPassword ? {} : { currentPassword: t("password.errors.currentRequired") }),
    ...newPasswordProblems(t, { newPassword, confirmPassword, currentPassword: currentPassword || undefined }),
  };
  if (Object.keys(problems).length > 0) return failFields(problems);

  const result = await actionApi(
    "/user/auth/change-password",
    { method: "POST", lang, body: { currentPassword, newPassword, confirmPassword } },
    session,
  );
  if (!result.ok) return result;
  return ok(null, t("account.ownPassword.saved"));
}

/** Two-step sign-in, step 1: a new secret as a QR code (data URL) and a key to type. */
export async function startTwoStepSetup(): Promise<ActionResult<{ qr: string; secret: string }>> {
  const { lang } = await actionContext();
  const session = await readSessionUncached();
  if (!session) return fail({ kind: "signedOut" });
  const result = await actionApi<{ data_url?: unknown; secret?: unknown }>(
    "/user/auth/generate-google-2fa",
    { method: "PUT", lang },
    session,
  );
  if (!result.ok) return result;
  const qr = result.data?.data_url;
  const secret = result.data?.secret;
  if (typeof qr !== "string" || !qr.startsWith("data:image/") || typeof secret !== "string") {
    return fail({ kind: "network" });
  }
  return ok({ qr, secret });
}

/**
 * Turns two-step sign-in on or off with a code (PUT /user/auth/google-2fa-check switches it).
 * The current state is read first, so a stale page can never switch it the wrong way.
 */
export async function setTwoStep(input: unknown): Promise<ActionResult<{ on: boolean }>> {
  const { lang, t } = await actionContext();
  const session = await readSessionUncached();
  if (!session) return fail({ kind: "signedOut" });
  const values = record(input);
  const turnOn = values.turnOn === true;
  const code = text(values.code, 6);
  if (!isCode(code, 6)) return failFields({ code: t("auth.errors.code6") });

  let current = session.user.twoFactor;
  let base = session;
  if (canAccess(viewerOf(session), featureAccess.profileView)) {
    const profile = await actionApi<{ google2faStatus?: unknown }>("/user/get-profile", { lang }, session);
    if (profile.ok) current = Number(profile.data?.google2faStatus) === 1;
    base = profile.session ?? session;
  }
  if (current === turnOn) {
    await updateSessionUser({ twoFactor: current }, base);
    return ok({ on: current });
  }

  const result = await actionApi("/user/auth/google-2fa-check", { method: "PUT", lang, body: { otp: code } }, base);
  if (!result.ok) return result;
  await updateSessionUser({ twoFactor: turnOn }, result.session);
  return ok({ on: turnOn }, t(turnOn ? "account.twoStep.turnedOn" : "account.twoStep.turnedOff"));
}
