"use server";

import { redirect } from "next/navigation";

import { UserType } from "@/config/access";
import type { Translator } from "@/i18n/translate";
import { fail, type ActionError } from "@/lib/action-result";
import { isCode } from "@/lib/codes";
import { safeNextPath } from "@/lib/next-path";
import { digitsOnly, formatMobile, MOBILE_DIGITS } from "@/lib/phone";

import { actionContext, failFields, failWith, record, text } from "../action-helpers";
import { publicApi } from "../api/client";
import { backendRequest } from "../api/backend";
import {
  deleteSealedCookie,
  deleteSession,
  getDeviceId,
  readSealedCookie,
  readSessionUncached,
  writeSealedCookie,
  writeSession,
} from "../session/store";
import { toSessionUser, type BackendUser } from "../session/user";

/** Who is signing in, as the backend wants it: type 2 = email, type 1 = mobile. */
type Identity = { type: 2; email: string } | { type: 1; mobile: string };

/** Kept in a sealed cookie between the password and the authenticator code (5 minutes, 5 tries). */
type CodeStep = { identity: Identity; next: string | null; tries: number };

const CODE_STEP_SECONDS = 5 * 60;
const MAX_CODE_TRIES = 5;
const ADMIN_LOGIN = 1;

export type SignInResult = { ok: true; step: "code" } | { ok: false; error: ActionError; restart?: boolean };

type LoginData = { accessToken?: unknown; refreshToken?: unknown; user?: BackendUser };

/** Reads the email or mobile choice. Returns field messages when something is missing. */
function readIdentity(
  input: Record<string, unknown>,
  t: Translator["t"],
): { identity: Identity } | { fields: Record<string, string> } {
  if (input.method === "mobile") {
    const dial = text(input.dial, 4).replace(/\D/g, "");
    const digits = digitsOnly(text(input.mobile, 40));
    if (!dial) return { fields: { dial: t("auth.errors.countryRequired") } };
    if (!digits) return { fields: { mobile: t("auth.errors.mobileRequired") } };
    if (!MOBILE_DIGITS.test(digits)) return { fields: { mobile: t("auth.errors.mobileInvalid") } };
    return { identity: { type: 1, mobile: formatMobile(dial, digits) } };
  }
  const email = text(input.email, 254).trim();
  if (!email) return { fields: { email: t("auth.errors.emailRequired") } };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { fields: { email: t("auth.errors.emailInvalid") } };
  return { identity: { type: 2, email } };
}

const identityBody = (identity: Identity) =>
  identity.type === 2 ? { type: 2, email: identity.email } : { type: 1, mobile: identity.mobile };

/**
 * Saves the session (tokens, user summary, permissions) and opens the page the person came from.
 * A sub admin's permission list is stored even when it is empty (the old portal kept a stale list).
 */
async function finishSignIn(data: LoginData | undefined, lang: string, next: string | null): Promise<SignInResult> {
  const accessToken = typeof data?.accessToken === "string" ? data.accessToken : "";
  const refreshToken = typeof data?.refreshToken === "string" ? data.refreshToken : "";
  if (!accessToken || !refreshToken || !data?.user) return fail({ kind: "network" });
  const user = toSessionUser(data.user);
  if (user.userType !== UserType.ADMIN && user.userType !== UserType.SUB_ADMIN) return fail({ kind: "permission" });

  let permissions: string[] = [];
  if (user.userType === UserType.SUB_ADMIN) {
    const response = await backendRequest("/role/permission-list", { lang, token: accessToken });
    const list = (response.body as { data?: unknown } | null)?.data;
    if (response.status === 200 && Array.isArray(list)) {
      permissions = list.filter((name): name is string => typeof name === "string");
    }
  }
  await writeSession({ accessToken, refreshToken, user, permissions });
  redirect(safeNextPath(next) ?? `/${lang}/dashboard`);
}

/** Step 1: email or mobile and password. Answers "code" when the account uses two-step sign-in. */
export async function signIn(input: unknown): Promise<SignInResult> {
  const { lang, t } = await actionContext();
  const values = record(input);
  const read = readIdentity(values, t);
  const password = text(values.password, 200);
  const fields: Record<string, string> = "fields" in read ? { ...read.fields } : {};
  if (!password) fields.password = t("auth.errors.passwordRequired");
  if (Object.keys(fields).length > 0 || "fields" in read) return failFields(fields);
  const next = safeNextPath(text(values.next, 1000));

  await deleteSealedCookie("twoStep");
  const deviceId = await getDeviceId();
  const result = await publicApi<LoginData>("/user/auth/login", {
    method: "POST",
    lang,
    body: { ...identityBody(read.identity), password, deviceId, loginUserType: ADMIN_LOGIN },
  });
  if (!result.ok) return { ok: false, error: result.error };

  // With two-step sign-in on, the server answers 200 with the message "2fa_enable" and no tokens.
  if (typeof result.data?.accessToken !== "string") {
    await writeSealedCookie<CodeStep>("twoStep", { identity: read.identity, next, tries: 0 }, CODE_STEP_SECONDS);
    return { ok: true, step: "code" };
  }
  return finishSignIn(result.data, lang, next);
}

/** Step 2 (two-step sign-in): the 6-digit code from Google Authenticator. */
export async function signInWithCode(input: unknown): Promise<SignInResult> {
  const { lang, t } = await actionContext();
  const code = text(record(input).code, 6);
  const step = await readSealedCookie<CodeStep>("twoStep");
  if (!step) return { ...failWith(t("auth.code.expired")), restart: true };
  if (!isCode(code, 6)) return failFields({ code: t("auth.errors.code6") });

  const deviceId = await getDeviceId();
  const result = await publicApi<LoginData>("/user/auth/google2fa-login", {
    method: "POST",
    lang,
    body: { ...identityBody(step.identity), otp: code, deviceId, loginUserType: ADMIN_LOGIN },
  });
  if (!result.ok) {
    if (result.error.kind === "network") return { ok: false, error: result.error };
    const tries = step.tries + 1;
    if (tries >= MAX_CODE_TRIES) {
      await deleteSealedCookie("twoStep");
      return { ...failWith(t("auth.code.tooManyTries")), restart: true };
    }
    await writeSealedCookie<CodeStep>("twoStep", { ...step, tries }, CODE_STEP_SECONDS);
    return { ok: false, error: result.error };
  }
  await deleteSealedCookie("twoStep");
  return finishSignIn(result.data, lang, step.next);
}

/** "Back" from the code step. */
export async function cancelCodeStep(): Promise<void> {
  await deleteSealedCookie("twoStep");
}

/**
 * Sign out: tells the backend to end this device's session, then clears the cookies whatever the
 * answer (so a failed call never leaves the person signed in here).
 */
export async function signOut(): Promise<never> {
  const { lang } = await actionContext();
  const session = await readSessionUncached();
  if (session) {
    const deviceId = await getDeviceId();
    await backendRequest("/user/auth/log-out", {
      method: "PATCH",
      query: { deviceId },
      lang,
      token: session.accessToken,
      timeoutMs: 8000,
    });
  }
  await deleteSession();
  redirect(`/${lang}/login?reason=signed-out`);
}

/**
 * The server signed this person out (socket `forceLogout`) or the session could not be renewed:
 * clear the cookie and open sign-in with a plain sentence. No backend call: the server already did it.
 */
export async function endSession(reason: unknown): Promise<never> {
  const { lang } = await actionContext();
  await deleteSession();
  redirect(`/${lang}/login?reason=${reason === "forced" ? "forced" : "ended"}`);
}
