"use server";

import { canAccess, everyone, type AccessRule } from "@/config/access";
import { notesAccess, supportAccess } from "@/config/comms-access";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { attachmentRules, checkFiles, kindOf, uploadName, type AttachmentPlace } from "@/lib/media/files";

import { actionContext, failWith, record, text } from "../action-helpers";
import { actionApi } from "../api/client";
import { viewerOf } from "../auth";
import { commsAllowed, isAdminType } from "../comms-access";
import { readSessionUncached } from "../session/store";

const rules: Record<AttachmentPlace, AccessRule> = {
  support: supportAccess.send,
  chat: everyone,
  notes: notesAccess.team,
  chatGroup: everyone,
};

/** S3 keys the backend hands out: `<folder>/<time>_<name>`. */
const KEY = /^[\w-]+(\/[\w.-]+)+$/;

export type UploadTarget = { url: string; fileKey: string };

/**
 * Step 1 of sending files (support reply, chat, note): checks each file against the place's
 * limits, then asks the backend (POST /upload/get-upload-signed-url) for one short-lived upload
 * address per file. The browser then PUTs each file there and sends the keys with the message.
 */
export async function getUploadTargets(input: unknown): Promise<ActionResult<UploadTarget[]>> {
  const { lang, t } = await actionContext();
  const session = await readSessionUncached();
  if (!session) return fail({ kind: "signedOut" });
  const values = record(input);
  const place = values.place;
  if (place !== "support" && place !== "chat" && place !== "notes" && place !== "chatGroup") return fail({ kind: "network" });
  const viewer = viewerOf(session);
  // Company and Site panels (C6): support replies and chat files, never notes.
  const allowed = isAdminType(viewer.userType)
    ? canAccess(viewer, rules[place])
    : place !== "notes" && commsAllowed(viewer, null, place === "support" ? "support" : "chat");
  if (!allowed) return fail({ kind: "permission" });
  const files = (Array.isArray(values.files) ? values.files : []).slice(0, 10).map((entry) => {
    const file = record(entry);
    return { name: text(file.name, 200), type: text(file.type, 100), size: Number(file.size) };
  });
  if (files.length === 0) return fail({ kind: "network" });
  const problem = checkFiles(place, files);
  if (problem?.kind === "tooMany") return failWith(t("comms.files.tooMany", { count: problem.max }));
  if (problem?.kind === "wrongType") return failWith(t("comms.files.wrongType", { name: problem.name }));
  if (problem?.kind === "tooBig") return failWith(t("comms.files.tooBig", { name: problem.name, size: problem.maxMb }));

  const folderName = attachmentRules[place].folder;
  const result = await actionApi<Array<{ url?: unknown; fileKey?: unknown }>>(
    "/upload/get-upload-signed-url",
    {
      method: "POST",
      lang,
      body: {
        files: files.map((file) => ({
          fileType: file.type || (kindOf(file) === "pdf" ? "application/pdf" : "application/octet-stream"),
          fileSize: file.size,
          fileName: uploadName(file.name),
          folderName,
        })),
      },
    },
    session,
  );
  if (!result.ok) return result;
  const targets = Array.isArray(result.data) ? result.data : [];
  const clean = targets.flatMap((target) =>
    typeof target?.url === "string" && /^https?:\/\//.test(target.url) && typeof target.fileKey === "string" && KEY.test(target.fileKey)
      ? [{ url: target.url, fileKey: target.fileKey }]
      : [],
  );
  if (clean.length !== files.length) return fail({ kind: "network" });
  return ok(clean);
}

/**
 * Step 3 for a chat group picture: the backend makes its thumbnail (POST
 * /upload/generate-s3-thumbnail), like the old inbox. A failure is fine: the picture still shows.
 */
export async function makeGroupThumbnail(input: unknown): Promise<ActionResult> {
  const { lang } = await actionContext();
  const session = await readSessionUncached();
  if (!session) return fail({ kind: "signedOut" });
  const key = text(record(input).key, 300);
  if (!KEY.test(key) || !key.startsWith(`${attachmentRules.chatGroup.folder}/`)) return fail({ kind: "network" });
  const result = await actionApi("/upload/generate-s3-thumbnail", { method: "POST", lang, body: { s3Key: key } }, session);
  return result.ok ? ok(null) : fail(result.error);
}
