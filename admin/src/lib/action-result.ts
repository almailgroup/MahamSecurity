import type { MessageKey } from "@/i18n/types";

/**
 * One way to describe a failed backend call, used by every server action and page.
 * Only plain data, so it can cross from the server to the browser.
 */
export type ActionError =
  /** 422 `{ error: { field: message } }`: show each message under its field. */
  | { kind: "fields"; fields: Record<string, string> }
  /** 406: the signed-in sub admin's role does not allow this. */
  | { kind: "permission" }
  /** 401 that a refresh could not fix: the session is over. */
  | { kind: "signedOut" }
  /** No answer, a timeout, an unreadable answer, or a server error (5xx). Offer "Try again". */
  | { kind: "network" }
  /** 404 with no JSON ("Cannot GET"): the server does not have this address yet and needs updating. */
  | { kind: "needsUpdate" }
  /** Any other answer: the server's own message, already in the person's language. */
  | { kind: "message"; message: string; status?: number };

export type ActionResult<T = null> = { ok: true; data: T; message?: string } | { ok: false; error: ActionError };

export const ok = <T>(data: T, message?: string): ActionResult<T> =>
  message ? { ok: true, data, message } : { ok: true, data };
export const fail = (error: ActionError): { ok: false; error: ActionError } => ({ ok: false, error });

function textOf(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

/**
 * Maps a backend status and (decrypted) body to an ActionError.
 * `status` is null when there was no usable answer at all.
 */
export function mapApiError(status: number | null, body: unknown): ActionError {
  if (status === null || status >= 500) return { kind: "network" };
  if (status === 404 && body === null) return { kind: "needsUpdate" };
  if (status === 401) return { kind: "signedOut" };
  if (status === 406) return { kind: "permission" };
  const record = typeof body === "object" && body !== null ? (body as Record<string, unknown>) : {};
  const error = record.error;
  if (status === 422 && typeof error === "object" && error !== null && !Array.isArray(error)) {
    const fields: Record<string, string> = {};
    for (const [field, message] of Object.entries(error)) {
      const text = textOf(message);
      if (text) fields[field] = text;
    }
    if (Object.keys(fields).length > 0) return { kind: "fields", fields };
  }
  const message = textOf(error) ?? textOf(record.message);
  if (message) return { kind: "message", message, status };
  return { kind: "network" };
}

/** Dictionary keys for the errors that have no server text. */
export const errorKeys = {
  permission: "errors.permission",
  signedOut: "errors.sessionEnded",
  network: "errors.network",
  needsUpdate: "errors.needsUpdate",
  fields: "errors.checkFields",
} as const satisfies Record<Exclude<ActionError["kind"], "message">, MessageKey>;

/** The sentence to show for an error. */
export function errorText(error: ActionError, t: (key: MessageKey) => string): string {
  if (error.kind === "message") return error.message;
  return t(errorKeys[error.kind]);
}
