"use server";

import { redirect } from "next/navigation";

import { dashboardPath, panelOfUserType, type AccountPanel } from "@/config/panels";
import { fail, type ActionError } from "@/lib/action-result";
import { isCode } from "@/lib/codes";
import { forcedReasonOf } from "@/lib/force-logout";
import { IDENTITY_PROBLEM_KEYS, identityBody, needsCountryCode, parseIdentity, type Identity } from "@/lib/identity";
import { safeNextPath } from "@/lib/next-path";
import { isNextForPanel } from "@/lib/panel-routing";

import { actionContext, failFields, failWith, record, text } from "../action-helpers";
import { publicApi } from "../api/client";
import { backendRequest } from "../api/backend";
import { currentAddress, signInLocation } from "../panel-address";
import { sealHandoff } from "../session/handoff";
import {
  deleteSealedCookie,
  deleteSession,
  getDeviceId,
  readSealedCookie,
  readSessionUncached,
  writeSealedCookie,
  writeSession,
} from "../session/store";
import type { SessionData } from "../session/types";
import type { Translator } from "@/i18n/translate";
import { companyNameOf, toSessionUser, type BackendUser } from "../session/user";
import { getServerSettings } from "../settings";

/*
 * The one sign-in for every panel (plan §2). No `loginUserType` is sent: the backend checks it only
 * when it is given (checkLoginUserType), and the account type it answers with decides the panel:
 * 1–2 Admin, 3–4 Company, 6 Site. Guards (5) and site supervisors (8) use the Maham app.
 */

/** Kept in a sealed cookie between the password and the authenticator code (5 minutes, 5 tries, like the server). */
type CodeStep = { identity: Identity; next: string | null; tries: number };

const CODE_STEP_SECONDS = 5 * 60;
const MAX_CODE_TRIES = 5;
/** Account types that only sign in on the mobile app. */
const APP_ONLY = new Set([5, 8]);

/** The form that carries the sealed one-minute pass to the panel's address. */
export type Handoff = { action: string; pass: string; panel: AccountPanel };

export type SignInResult =
  | { ok: true; step: "code" }
  /** A guard or site supervisor: "Please use the Maham app". */
  | { ok: true; step: "app" }
  | { ok: true; step: "handoff"; handoff: Handoff }
  | { ok: false; error: ActionError; restart?: boolean };

type LoginData = { accessToken?: unknown; refreshToken?: unknown; user?: BackendUser };

/** The server's own "use the app" refusal for guards signing in from a browser (`user.user_not_login_web`). */
const APP_REFUSALS = ["This user has not logged in through the web", "هذا المستخدم لم يسجل الدخول عبر الويب"];

const isAppRefusal = (error: ActionError) =>
  error.kind === "message" && APP_REFUSALS.some((sentence) => error.message.trim().startsWith(sentence));

/** Reads the "Email or mobile number" field. Returns field messages when it cannot be read. */
function readIdentity(
  input: Record<string, unknown>,
  t: Translator["t"],
): { identity: Identity } | { fields: Record<string, string> } {
  const typed = text(input.identity, 254);
  const parsed = parseIdentity(typed, text(input.dial, 4));
  if (parsed.ok) return { identity: parsed.identity };
  const field = parsed.problem === "country" && needsCountryCode(typed) ? "dial" : "identity";
  return { fields: { [field]: t(IDENTITY_PROBLEM_KEYS[parsed.problem]) } };
}

/** Ends a session the backend opened for an account that cannot use the portal, on the same device. */
async function signOutAtOnce(accessToken: string, deviceId: string, lang: string): Promise<void> {
  await backendRequest("/user/auth/log-out", { method: "PATCH", query: { deviceId }, lang, token: accessToken, timeoutMs: 8000 });
}

/** Permission names of a sub admin's (2) or company staff member's (4) role. */
async function permissionsOf(userType: number, accessToken: string, lang: string): Promise<string[]> {
  if (userType !== 2 && userType !== 4) return [];
  const response = await backendRequest("/role/permission-list", { lang, token: accessToken });
  const list = (response.body as { data?: unknown } | null)?.data;
  if (response.status === 200 && Array.isArray(list)) return list.filter((name): name is string => typeof name === "string");
  return [];
}

/** A company owner's company name (GET /user/get-profile `companyDetails`); the sign-in answer has none. */
async function companyNameFor(accessToken: string, lang: string): Promise<string> {
  const response = await backendRequest("/user/get-profile", { lang, token: accessToken });
  const data = (response.body as { data?: unknown } | null)?.data;
  return response.status === 200 && data && typeof data === "object" ? companyNameOf(data as BackendUser) : "";
}

/**
 * Builds the session (tokens, user summary, permissions) and opens the account's panel: in
 * single-host mode by saving the session here; on the welcome address by handing a sealed pass to
 * the panel's own address. A sub admin's or staff member's permission list is stored even when empty.
 */
async function finishSignIn(
  data: LoginData | undefined,
  lang: string,
  next: string | null,
  deviceId: string,
): Promise<SignInResult> {
  const accessToken = typeof data?.accessToken === "string" ? data.accessToken : "";
  const refreshToken = typeof data?.refreshToken === "string" ? data.refreshToken : "";
  if (!accessToken || !refreshToken || !data?.user) return fail({ kind: "network" });
  const user = toSessionUser(data.user);
  const panel = panelOfUserType(user.userType);
  if (!panel) {
    // The server gave tokens (site supervisors; guards are refused before this): end that session
    // at once on the same device.
    await signOutAtOnce(accessToken, deviceId, lang);
    return APP_ONLY.has(user.userType) ? { ok: true, step: "app" } : fail({ kind: "permission" });
  }

  const [permissions, companyName] = await Promise.all([
    permissionsOf(user.userType, accessToken, lang),
    user.userType === 3 ? companyNameFor(accessToken, lang) : Promise.resolve(""),
  ]);
  if (user.company && companyName) user.company = { ...user.company, name: companyName };
  const session: SessionData = { accessToken, refreshToken, user, permissions };
  const safeNext = safeNextPath(next);
  const nextInPanel = safeNext && isNextForPanel(safeNext, panel) ? safeNext : null;

  const here = await currentAddress();
  if (here.mode === "address" && here.origins) {
    const pass = await sealHandoff({ session, deviceId, panel, next: nextInPanel }, getServerSettings().sessionSecret);
    return { ok: true, step: "handoff", handoff: { action: `${here.origins[panel]}/api/session/accept`, pass, panel } };
  }
  await writeSession(session);
  redirect(nextInPanel ?? `/${lang}${dashboardPath(panel)}`);
}

/** Step 1: email or mobile number and password. Answers "code" when the account uses two-step sign-in. */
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
    body: { ...identityBody(read.identity), password, deviceId },
    browser: true,
  });
  if (!result.ok) return isAppRefusal(result.error) ? { ok: true, step: "app" } : { ok: false, error: result.error };

  // With two-step sign-in on, the server answers 200 with the message "2fa_enable" and no tokens.
  if (typeof result.data?.accessToken !== "string") {
    await writeSealedCookie<CodeStep>("twoStep", { identity: read.identity, next, tries: 0 }, CODE_STEP_SECONDS);
    return { ok: true, step: "code" };
  }
  return finishSignIn(result.data, lang, next, deviceId);
}

/**
 * Step 2 (two-step sign-in): the 6-digit code from Google Authenticator. The server allows 5 codes
 * per password sign-in within 5 minutes and locks the code step for 15 minutes after 10 wrong
 * codes; its messages are shown as they are.
 */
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
    body: { ...identityBody(step.identity), otp: code, deviceId },
    browser: true,
  });
  if (!result.ok) {
    if (result.error.kind === "network") return { ok: false, error: result.error };
    if (isAppRefusal(result.error)) {
      await deleteSealedCookie("twoStep");
      return { ok: true, step: "app" };
    }
    const tries = step.tries + 1;
    if (tries >= MAX_CODE_TRIES) {
      await deleteSealedCookie("twoStep");
      return { ok: false, error: result.error, restart: true };
    }
    await writeSealedCookie<CodeStep>("twoStep", { ...step, tries }, CODE_STEP_SECONDS);
    return { ok: false, error: result.error };
  }
  await deleteSealedCookie("twoStep");
  return finishSignIn(result.data, lang, step.next, deviceId);
}

/** "Back" from the code step. */
export async function cancelCodeStep(): Promise<void> {
  await deleteSealedCookie("twoStep");
}

/**
 * Sign out: tells the backend to end this device's session, then clears the cookies whatever the
 * answer (so a failed call never leaves the person signed in here). On a panel's own address the
 * person lands on the welcome address's sign-in.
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
  redirect(signInLocation(await currentAddress(), lang, { reason: "signed-out" }));
}

/**
 * The server signed this person out (socket `forceLogout`, with its reason) or the session could
 * not be renewed: clear the cookie and open sign-in with a plain sentence. No backend call: the
 * server already did it.
 */
export async function endSession(reason: unknown, detail?: unknown): Promise<never> {
  const { lang } = await actionContext();
  await deleteSession();
  const forced = reason === "forced";
  const why = forced ? forcedReasonOf(detail) : null;
  redirect(
    signInLocation(await currentAddress(), lang, {
      reason: forced ? "forced" : "ended",
      ...(why ? { why } : {}),
    }),
  );
}
