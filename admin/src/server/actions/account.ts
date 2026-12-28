"use server";

import { canAccess, featureAccess } from "@/config/access";
import { canPanelAccess } from "@/config/company-panel";
import { peopleAccess } from "@/config/company-people";
import { canUseOwnAccount } from "@/config/own-account";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { isCode } from "@/lib/codes";

import { actionContext, failFields, failWith, record, text } from "../action-helpers";
import { actionApi } from "../api/client";
import { viewerOf } from "../auth";
import { newPasswordProblems } from "../passwords";
import { updateSessionUser } from "../session-update";
import { deleteSealedCookie, readSealedCookie, readSessionUncached, writeSealedCookie } from "../session/store";

/*
 * Changing ANOTHER account's password (inventory Fact 13), shared by the company and sub admin
 * screens through <ChangeUserPasswordDialog>. The backend only checks that the signed-in person
 * has two-step sign-in on; the old portal asked for a fresh code in the browser only. Here the
 * code is checked by the server and remembered for 5 minutes in a sealed cookie, so the password
 * cannot be changed without it.
 */

type Verified = { by: string; at: number };
const VERIFIED_SECONDS = 5 * 60;

/** Is two-step sign-in on for the signed-in person? Asks the server when the role allows it. */
export async function getMyTwoStepStatus(): Promise<ActionResult<{ on: boolean }>> {
  const { lang } = await actionContext();
  const session = await readSessionUncached();
  if (!session) return fail({ kind: "signedOut" });
  if (!canUseOwnAccount(viewerOf(session), "view")) return ok({ on: session.user.twoFactor });
  const profile = await actionApi<{ google2faStatus?: unknown }>("/user/get-profile", { lang }, session);
  if (!profile.ok) return profile;
  const on = Number(profile.data?.google2faStatus) === 1;
  if (on !== session.user.twoFactor) await updateSessionUser({ twoFactor: on }, profile.session);
  return ok({ on });
}

/** Step 1: the authenticator code (POST /user/auth/google-2fa-verify). */
export async function verifyMyCode(input: unknown): Promise<ActionResult> {
  const { lang, t } = await actionContext();
  const session = await readSessionUncached();
  if (!session) return fail({ kind: "signedOut" });
  const code = text(record(input).code, 6);
  if (!isCode(code, 6)) return failFields({ code: t("auth.errors.code6") });
  const result = await actionApi("/user/auth/google-2fa-verify", { method: "POST", lang, body: { otp: code } }, session);
  if (!result.ok) return result;
  await writeSealedCookie<Verified>("verified", { by: session.user.id, at: Date.now() }, VERIFIED_SECONDS);
  return ok(null);
}

/** Step 2: the new password (POST /user/auth/reset-user-password). The person is signed out everywhere. */
export async function changeUserPassword(input: unknown): Promise<ActionResult & { needCode?: boolean }> {
  const { lang, t } = await actionContext();
  const session = await readSessionUncached();
  if (!session) return fail({ kind: "signedOut" });
  const viewer = viewerOf(session);
  if (
    !canAccess(viewer, featureAccess.companyPassword) &&
    !canAccess(viewer, featureAccess.subAdminPassword) &&
    !canPanelAccess(viewer, peopleAccess.anyPassword)
  ) {
    return fail({ kind: "permission" });
  }
  const verified = await readSealedCookie<Verified>("verified");
  if (!verified || verified.by !== session.user.id) return { ...failWith(t("userPassword.codeExpired")), needCode: true };

  const values = record(input);
  const userId = text(values.userId, 64);
  const newPassword = text(values.newPassword, 100);
  const confirmPassword = text(values.confirmPassword, 100);
  if (!/^[a-f0-9]{24}$/i.test(userId)) return fail({ kind: "network" });
  const problems = newPasswordProblems(t, { newPassword, confirmPassword });
  if (problems) return failFields(problems);

  const result = await actionApi(
    "/user/auth/reset-user-password",
    { method: "POST", lang, body: { userId, newPassword, confirmPassword } },
    session,
  );
  if (!result.ok) return result;
  await deleteSealedCookie("verified");
  return ok(null, result.message);
}
