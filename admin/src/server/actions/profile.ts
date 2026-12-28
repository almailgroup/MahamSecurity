"use server";

import type { featureAccess } from "@/config/access";
import { canUseOwnAccount, confirmsDeletionWithName } from "@/config/own-account";
import { isLocale } from "@/i18n/config";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { isCode } from "@/lib/codes";
import { digitsOnly, formatMobile, MOBILE_DIGITS } from "@/lib/phone";

import { actionContext, failFields, failWith, record, text } from "../action-helpers";
import { actionApi } from "../api/client";
import { viewerOf } from "../auth";
import { updateSessionUser } from "../session-update";
import { deleteSealedCookie, readSealedCookie, readSessionUncached, writeSealedCookie } from "../session/store";
import type { SessionData } from "../session/types";

const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
const PHOTO_MAX_BYTES = 5 * 1024 * 1024;
const PHOTO_KEY = /^profile\/[\w.-]{1,200}$/;

async function signedInWith(rule: keyof typeof featureAccess): Promise<SessionData | ActionResult<never>> {
  const session = await readSessionUncached();
  if (!session) return fail({ kind: "signedOut" });
  if (!canUseOwnAccount(viewerOf(session), rule === "profileView" ? "view" : "edit")) return fail({ kind: "permission" });
  return session;
}

const isFailure = (value: SessionData | ActionResult<never>): value is ActionResult<never> => "ok" in value;

/** Your own name (PUT /user/update-personal-profile). */
export async function saveName(input: unknown): Promise<ActionResult> {
  const { lang, t } = await actionContext();
  const session = await signedInWith("profileEdit");
  if (isFailure(session)) return session;
  const name = text(record(input).name, 200).trim().replace(/\s+/g, " ");
  if (!name) return failFields({ name: t("account.details.errors.nameRequired") });
  if (name.length < 2 || name.length > 50) return failFields({ name: t("account.details.errors.nameLength") });

  const result = await actionApi("/user/update-personal-profile", { method: "PUT", lang, body: { name } }, session);
  if (!result.ok) return result;
  await updateSessionUser({ name }, result.session);
  return ok(null, t("account.details.nameSaved"));
}

/** Step 1 of a new photo: the backend gives a 60-second upload address for the browser. */
export async function getPhotoUploadUrl(input: unknown): Promise<ActionResult<{ url: string; fileKey: string }>> {
  const { lang, t } = await actionContext();
  const session = await signedInWith("profileEdit");
  if (isFailure(session)) return session;
  const values = record(input);
  const fileType = text(values.fileType, 50);
  const fileSize = Number(values.fileSize);
  const fileName = text(values.fileName, 200).replace(/[^\w.-]+/g, "_") || "photo";
  if (!(PHOTO_TYPES as readonly string[]).includes(fileType)) return failWith(t("account.photo.wrongType"));
  if (!Number.isFinite(fileSize) || fileSize <= 0 || fileSize > PHOTO_MAX_BYTES) {
    return failWith(t("account.photo.tooBig"));
  }

  const result = await actionApi<Array<{ url?: unknown; fileKey?: unknown }>>(
    "/upload/get-upload-signed-url",
    { method: "POST", lang, body: { files: [{ fileType, fileSize, fileName, folderName: "profile" }] } },
    session,
  );
  if (!result.ok) return result;
  const first = Array.isArray(result.data) ? result.data[0] : undefined;
  if (typeof first?.url !== "string" || typeof first.fileKey !== "string" || !PHOTO_KEY.test(first.fileKey)) {
    return fail({ kind: "network" });
  }
  return ok({ url: first.url, fileKey: first.fileKey });
}

/** Step 2: after the browser uploaded the file, make the thumbnail and save the photo. */
export async function savePhoto(input: unknown): Promise<ActionResult> {
  const { lang, t } = await actionContext();
  const session = await signedInWith("profileEdit");
  if (isFailure(session)) return session;
  const fileKey = text(record(input).fileKey, 250);
  if (!PHOTO_KEY.test(fileKey)) return failWith(t("account.photo.uploadFailed"));

  // The thumbnail is a nicety: the photo is saved even when it cannot be made.
  const thumbnail = await actionApi("/upload/generate-s3-thumbnail", { method: "POST", lang, body: { s3Key: fileKey } }, session);
  const current = thumbnail.session ?? session;
  const result = await actionApi(
    "/user/update-personal-profile",
    { method: "PUT", lang, body: { profileImage: fileKey } },
    current,
  );
  if (!result.ok) return result;
  await updateSessionUser({ photo: fileKey }, result.session);
  return ok(null, t("account.photo.saved"));
}

/**
 * The language for messages the server sends (push notifications, emails), saved when the person
 * switches language, like the old portal. Quietly skipped when their role cannot edit the profile.
 */
export async function rememberLanguage(language: unknown): Promise<void> {
  if (!isLocale(language)) return;
  const session = await readSessionUncached();
  if (!session || !canUseOwnAccount(viewerOf(session), "edit")) return;
  await actionApi("/user/update-personal-profile", { method: "PUT", lang: language, body: { language } }, session);
}

/* ---------------------------------------------------------------------------------------------- */
/* Changing your own email address or mobile number                                              */
/* ---------------------------------------------------------------------------------------------- */

/** Progress of a change, in a sealed cookie (15 minutes). */
type ContactProgress = {
  type: 1 | 2;
  stage: "old-code" | "new-value" | "new-code";
  token: string;
  /** Where the last code went. */
  contact: string;
  newValue?: string;
  sentAt: number;
};

/** What the page needs to show the current step. */
export type ContactStep = { stage: ContactProgress["stage"] | "start"; contact: string; sentAt: number };

const CONTACT_SECONDS = 15 * 60;
const RESEND_AFTER_MS = 60_000;
const contactType = (value: unknown): 1 | 2 => (value === "mobile" ? 1 : 2);
const stepOf = (progress: ContactProgress): ContactStep => ({
  stage: progress.stage,
  contact: progress.contact,
  sentAt: progress.sentAt,
});

/** Step 1: send a code to the current email address or mobile number. */
export async function sendCurrentContactCode(input: unknown): Promise<ActionResult<ContactStep>> {
  const { lang } = await actionContext();
  const session = await signedInWith("profileEdit");
  if (isFailure(session)) return session;
  const type = contactType(record(input).type);
  const result = await actionApi<{ token?: unknown }>("/user/send-otp-old-cred", { method: "POST", lang, body: { type } }, session);
  if (!result.ok) return result;
  if (typeof result.data?.token !== "string") return fail({ kind: "network" });
  const progress: ContactProgress = {
    type,
    stage: "old-code",
    token: result.data.token,
    contact: type === 2 ? session.user.email : session.user.mobile,
    sentAt: Date.now(),
  };
  await writeSealedCookie("credential", progress, CONTACT_SECONDS);
  return ok(stepOf(progress), result.message);
}

/** Steps 2 and 4: the 4-digit code. After step 4 the new address is saved. */
export async function checkContactCode(input: unknown): Promise<ActionResult<ContactStep & { done?: boolean }>> {
  const { lang, t } = await actionContext();
  const session = await signedInWith("profileEdit");
  if (isFailure(session)) return session;
  const progress = await readSealedCookie<ContactProgress>("credential");
  if (!progress || (progress.stage !== "old-code" && progress.stage !== "new-code")) {
    return failWith(t("account.contact.expired"));
  }
  const code = text(record(input).code, 4);
  if (!isCode(code, 4)) return failFields({ code: t("auth.errors.code4") });

  const verifyType = progress.stage === "old-code" ? 2 : 3;
  const verified = await actionApi<{ token?: unknown }>(
    "/user/auth/verify-otp",
    { method: "POST", lang, body: { otp: code, token: progress.token, verifyType, type: progress.type } },
    session,
  );
  if (!verified.ok) return verified;
  if (typeof verified.data?.token !== "string") return fail({ kind: "network" });

  if (progress.stage === "old-code") {
    const next: ContactProgress = { ...progress, stage: "new-value", token: verified.data.token };
    await writeSealedCookie("credential", next, CONTACT_SECONDS);
    return ok(stepOf(next));
  }

  const newValue = progress.newValue ?? "";
  const body =
    progress.type === 2
      ? { email: newValue, emailToken: verified.data.token }
      : { mobile: newValue, mobileToken: verified.data.token };
  const saved = await actionApi("/user/update-personal-profile", { method: "PUT", lang, body }, verified.session ?? session);
  if (!saved.ok) return saved;
  await deleteSealedCookie("credential");
  await updateSessionUser(progress.type === 2 ? { email: newValue } : { mobile: newValue }, saved.session);
  return ok(
    { stage: "start", contact: newValue, sentAt: 0, done: true },
    t(progress.type === 2 ? "account.contact.doneEmail" : "account.contact.doneMobile"),
  );
}

/** Step 3: the new email address or mobile number; a code is sent to it. */
export async function sendNewContactCode(input: unknown): Promise<ActionResult<ContactStep>> {
  const { lang, t } = await actionContext();
  const session = await signedInWith("profileEdit");
  if (isFailure(session)) return session;
  const progress = await readSealedCookie<ContactProgress>("credential");
  if (!progress || progress.stage !== "new-value") return failWith(t("account.contact.expired"));
  const values = record(input);

  let newValue: string;
  if (progress.type === 2) {
    newValue = text(values.email, 254).trim();
    if (!newValue) return failFields({ email: t("auth.errors.emailRequired") });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newValue)) return failFields({ email: t("auth.errors.emailInvalid") });
    if (newValue.toLowerCase() === session.user.email.toLowerCase()) {
      return failFields({ email: t("account.contact.sameEmail") });
    }
  } else {
    const dial = text(values.dial, 4).replace(/\D/g, "");
    const digits = digitsOnly(text(values.mobile, 40));
    if (!dial) return failFields({ dial: t("auth.errors.countryRequired") });
    if (!digits) return failFields({ mobile: t("auth.errors.mobileRequired") });
    if (!MOBILE_DIGITS.test(digits)) return failFields({ mobile: t("auth.errors.mobileInvalid") });
    newValue = formatMobile(dial, digits);
    if (newValue === session.user.mobile) return failFields({ mobile: t("account.contact.sameMobile") });
  }

  const body = progress.type === 2 ? { type: 2, email: newValue, token: progress.token } : { type: 1, mobile: newValue, token: progress.token };
  const result = await actionApi<{ token?: unknown }>("/user/change-credential", { method: "POST", lang, body }, session);
  if (!result.ok) return result;
  if (typeof result.data?.token !== "string") return fail({ kind: "network" });
  const next: ContactProgress = {
    ...progress,
    stage: "new-code",
    token: result.data.token,
    contact: newValue,
    newValue,
    sentAt: Date.now(),
  };
  await writeSealedCookie("credential", next, CONTACT_SECONDS);
  return ok(stepOf(next), result.message);
}

/** "Send a new code" on steps 2 and 4, 60 seconds after the last one. */
export async function resendContactCode(): Promise<ActionResult<ContactStep>> {
  const { lang, t } = await actionContext();
  const session = await signedInWith("profileEdit");
  if (isFailure(session)) return session;
  const progress = await readSealedCookie<ContactProgress>("credential");
  if (!progress || (progress.stage !== "old-code" && progress.stage !== "new-code")) {
    return failWith(t("account.contact.expired"));
  }
  if (Date.now() - progress.sentAt < RESEND_AFTER_MS) return ok(stepOf(progress));
  const result = await actionApi<{ token?: unknown }>(
    "/user/auth/resend-otp",
    { method: "POST", lang, body: { preToken: progress.token, type: progress.type } },
    session,
  );
  if (!result.ok) return result;
  if (typeof result.data?.token !== "string") return fail({ kind: "network" });
  const next: ContactProgress = { ...progress, token: result.data.token, sentAt: Date.now() };
  await writeSealedCookie("credential", next, CONTACT_SECONDS);
  return ok(stepOf(next), t("account.contact.resent", { contact: next.contact }));
}

export async function cancelContactChange(): Promise<void> {
  await deleteSealedCookie("credential");
}

/* ---------------------------------------------------------------------------------------------- */
/* Delete my account (sub admins only)                                                            */
/* ---------------------------------------------------------------------------------------------- */

export async function requestAccountDeletion(input: unknown): Promise<ActionResult> {
  const { lang, t } = await actionContext();
  const session = await readSessionUncached();
  if (!session) return fail({ kind: "signedOut" });
  if (!canUseOwnAccount(viewerOf(session), "delete")) return fail({ kind: "permission" });
  const values = record(input);
  if (confirmsDeletionWithName(session.user.userType)) {
    // The Company and Site panels ask for the account's name instead of a word.
    const same = (value: string) => value.trim().replace(/\s+/g, " ").toLocaleLowerCase();
    if (!session.user.name.trim() || same(text(values.word, 200)) !== same(session.user.name)) {
      return failFields({ word: t("panel.account.delete.mismatch", { name: session.user.name }) });
    }
  } else {
    const typed = text(values.word, 20).trim();
    const word = t("account.deletion.word");
    if (typed.toLocaleUpperCase() !== word.toLocaleUpperCase() && typed.toUpperCase() !== "DELETE") {
      return failFields({ word: t("account.deletion.wordMismatch", { word }) });
    }
  }
  const reason = text(values.reason, 500).trim();
  const result = await actionApi(
    "/user/account-delete-request",
    { method: "POST", lang, body: reason ? { accountDeleteReason: reason } : {} },
    session,
  );
  if (!result.ok) return result;
  return ok(null, t(confirmsDeletionWithName(session.user.userType) ? "panel.account.delete.sent" : "account.deletion.sent"));
}
