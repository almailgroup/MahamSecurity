"use server";

import { canOps, type OpsKey } from "@/config/company-ops";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { checkUploads, isUploadPlace, uploadRules, uploadType, type UploadPlace } from "@/lib/ops/common";
import { uploadName } from "@/lib/media/files";

import { actionContext, failWith, record, text } from "../action-helpers";
import { opsApi, opsSession, refused } from "../ops/access";

/** Who may upload for which form: any of the keys whose form takes files. */
const placeKeys: Record<UploadPlace, OpsKey[]> = {
  incident: ["incidentFile", "incidentRespond"],
  task: ["taskAdd", "taskEdit"],
  note: ["notes"],
  delivery: ["deliveryHandle"],
  asset: ["assetAdd", "assetEdit"],
  complaint: ["complaintFile"],
};

export type UploadTarget = { url: string; fileKey: string };

/**
 * Step 1 of attaching files to an operations form: checks each file against the form's limits,
 * then asks the backend (POST /upload/get-upload-signed-url) for one short-lived upload address
 * per file. The browser PUTs each file there; the form sends only the storage keys.
 */
export async function getOpsUploadTargets(input: unknown): Promise<ActionResult<UploadTarget[]>> {
  const { t } = await actionContext();
  const values = record(input);
  const place = values.place;
  if (!isUploadPlace(place)) return fail({ kind: "network" });
  const access = await opsSession();
  if (refused(access)) return access;
  if (!placeKeys[place].some((key) => canOps(access.viewer, key, access.panel))) return fail({ kind: "permission" });
  const files = (Array.isArray(values.files) ? values.files : []).slice(0, 10).map((entry) => {
    const file = record(entry);
    return { name: text(file.name, 200), type: text(file.type, 120), size: Number(file.size) };
  });
  if (files.length === 0) return fail({ kind: "network" });
  const already = record(values.already);
  const problem = checkUploads(place, files, { count: Number(already.count) || 0, bytes: Number(already.bytes) || 0 });
  if (problem?.kind === "tooMany") return failWith(t("ops.files.tooMany", { count: problem.max }));
  if (problem?.kind === "wrongType") return failWith(t("ops.files.wrongType", { name: problem.name }));
  if (problem?.kind === "tooBig") return failWith(t("ops.files.tooBig", { name: problem.name, size: problem.maxMb }));
  if (problem?.kind === "tooBigTogether") return failWith(t("ops.files.tooBigTogether", { size: problem.maxMb }));
  const result = await opsApi<Array<{ url?: unknown; fileKey?: unknown }>>(access, "/upload/get-upload-signed-url", {
    method: "POST",
    body: {
      files: files.map((file) => ({ fileType: uploadType(place, file), fileSize: file.size, fileName: uploadName(file.name), folderName: uploadRules[place].folder })),
    },
  });
  if (!result.ok) return result;
  const targets = (Array.isArray(result.data) ? result.data : []).map((entry) => ({
    url: typeof entry?.url === "string" ? entry.url : "",
    fileKey: typeof entry?.fileKey === "string" ? entry.fileKey : "",
  }));
  if (targets.length !== files.length || targets.some((entry) => !entry.url || !entry.fileKey)) return fail({ kind: "network" });
  return ok(targets);
}
