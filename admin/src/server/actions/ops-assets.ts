"use server";

import { refresh } from "next/cache";

import { ok, type ActionResult } from "@/lib/action-result";
import { canGive, canGiveOn, canRemove, canSwitch, canTakeBack, assetSchema, categorySchema, CONDITIONS, giveSchema, LEVELS, notesSchema, toAsset, toCategory, type Condition } from "@/lib/ops/assets";
import { OBJECT_ID, readUploaded, type UploadedFile } from "@/lib/ops/common";
import { toOptions, type Option } from "@/lib/time/model";
import { arr } from "@/lib/time/read";

import { actionContext, failFields, failWith, record, text } from "../action-helpers";
import { opsApi, opsSession, refused, type OpsSession } from "../ops/access";
import { fieldMessages } from "../team-access";
import { imageBase } from "../time/load";

/*
 * Assets (inventory-company-ops §4.3). The company adds, changes, gives out and takes back
 * assets; site management only reads them. Every button re-reads the asset first.
 */

const photoBody = (file: UploadedFile) => ({ name: file.name, fileUrl: file.key, path: file.key, fileType: file.type, type: file.type, fileSize: file.size, size: file.size, thumbnail: null });

async function readAsset(access: OpsSession, id: string) {
  const result = await opsApi(access, `/assets/${id}`);
  if (!result.ok) return result;
  const asset = toAsset(result.data, imageBase());
  return asset.id ? ok(asset) : null;
}

/** POST /assets or PUT /assets/:id. The photos sent are all the asset keeps. */
export async function saveAsset(input: unknown): Promise<ActionResult<{ id: string } | null>> {
  const { t } = await actionContext();
  const values = record(input);
  const id = text(values.id, 64);
  if (id && !OBJECT_ID.test(id)) return failWith(t("ops.assets.notFound"));
  const access = await opsSession(id ? "assetEdit" : "assetAdd");
  if (refused(access)) return access;
  const checked = assetSchema.safeParse({
    name: text(values.name, 200),
    serial: text(values.serial, 200),
    category: text(values.category, 64),
    condition: text(values.condition, 20),
    description: text(values.description, 1000),
  });
  if (!checked.success) return failFields(fieldMessages(checked.error.issues, t));
  const photos = readUploaded(values.photos);
  if (photos === null) return failWith(t("ops.files.failed"));
  const body = {
    name: checked.data.name.trim(),
    serialNumber: checked.data.serial.trim(),
    category: checked.data.category,
    condition: CONDITIONS[checked.data.condition as Condition],
    description: checked.data.description.trim(),
    photos: photos.map(photoBody),
  };
  const result = await opsApi(access, id ? `/assets/${id}` : "/assets", { method: id ? "PUT" : "POST", body });
  if (!result.ok) return result;
  refresh();
  const saved = toAsset(result.data, imageBase());
  return ok({ id: id || saved.id }, t(id ? "ops.assets.saved" : "ops.assets.addedAsset", { name: body.name }));
}

/** DELETE /assets/:id: only an available asset. */
export async function deleteAsset(input: unknown): Promise<ActionResult> {
  const { t } = await actionContext();
  const id = text(record(input).id, 64);
  if (!OBJECT_ID.test(id)) return failWith(t("ops.assets.notFound"));
  const access = await opsSession("assetDelete");
  if (refused(access)) return access;
  const found = await readAsset(access, id);
  if (!found) return failWith(t("ops.assets.notFound"));
  if (!found.ok) return found;
  if (!canRemove(found.data)) return failWith(t("ops.assets.changed"));
  const result = await opsApi(access, `/assets/${id}`, { method: "DELETE" });
  if (!result.ok) return result;
  refresh();
  return ok(null, t("ops.assets.deleted", { name: found.data.name }));
}

/** PATCH /assets/:id/status: switch an available asset on or off. */
export async function switchAsset(input: unknown): Promise<ActionResult> {
  const { t } = await actionContext();
  const values = record(input);
  const id = text(values.id, 64);
  if (!OBJECT_ID.test(id)) return failWith(t("ops.assets.notFound"));
  const access = await opsSession("assetEdit");
  if (refused(access)) return access;
  const found = await readAsset(access, id);
  if (!found) return failWith(t("ops.assets.notFound"));
  if (!found.ok) return found;
  if (!canSwitch(found.data)) return failWith(t("ops.assets.changed"));
  const on = values.on === true;
  const result = await opsApi(access, `/assets/${id}/status`, { method: "PATCH", body: { isActive: on ? 1 : 2 } });
  if (!result.ok) return result;
  refresh();
  return ok(null, t(on ? "ops.assets.switchedOn" : "ops.assets.switchedOff", { name: found.data.name }));
}

/**
 * POST /assets/assignments: give assets to a site's supervisor (level 1) or to an employee there
 * (level 2, sent without the site, as the old portal). `again` gives an asset that is out to someone else.
 */
export async function giveAssets(input: unknown): Promise<ActionResult> {
  const { t } = await actionContext();
  const values = record(input);
  const id = text(values.id, 64);
  if (!OBJECT_ID.test(id)) return failWith(t("ops.assets.notFound"));
  const access = await opsSession("assetAssign");
  if (refused(access)) return access;
  const checked = giveSchema.safeParse({ target: text(values.target, 20), site: text(values.site, 64), person: text(values.person, 64), notes: text(values.notes, 1000) });
  if (!checked.success) return failFields(fieldMessages(checked.error.issues, t));
  const found = await readAsset(access, id);
  if (!found) return failWith(t("ops.assets.notFound"));
  if (!found.ok) return found;
  const again = values.again === true;
  if (again ? !canGiveOn(found.data) : !canGive(found.data)) return failWith(t("ops.assets.changed"));
  const more = again ? [] : arr(values.more).map((entry) => String(entry)).filter((entry) => OBJECT_ID.test(entry) && entry !== id).slice(0, 50);
  const target = checked.data.target as keyof typeof LEVELS;
  const result = await opsApi(access, "/assets/assignments", {
    method: "POST",
    body: {
      level: LEVELS[target],
      toUserId: checked.data.person,
      ...(target === "site" ? { toSiteId: checked.data.site } : {}),
      assetIds: [id, ...more],
      notes: checked.data.notes.trim(),
      ...(again ? { reassign: true } : {}),
    },
  });
  if (!result.ok) return result;
  refresh();
  return ok(null, t(again ? "ops.assets.givenOn" : "ops.assets.given", { count: 1 + more.length }));
}

/** POST /assets/:id/return: back to the company's store. */
export async function takeBackAsset(input: unknown): Promise<ActionResult> {
  const { t } = await actionContext();
  const values = record(input);
  const id = text(values.id, 64);
  if (!OBJECT_ID.test(id)) return failWith(t("ops.assets.notFound"));
  const access = await opsSession("assetAssign");
  if (refused(access)) return access;
  const checked = notesSchema.safeParse({ notes: text(values.notes, 1000) });
  if (!checked.success) return failFields(fieldMessages(checked.error.issues, t));
  const found = await readAsset(access, id);
  if (!found) return failWith(t("ops.assets.notFound"));
  if (!found.ok) return found;
  if (!canTakeBack(found.data)) return failWith(t("ops.assets.changed"));
  const result = await opsApi(access, `/assets/${id}/return`, { method: "POST", body: { notes: checked.data.notes.trim() } });
  if (!result.ok) return result;
  refresh();
  return ok(null, t("ops.assets.takenBack", { name: found.data.name }));
}

/** The people of one site who can receive assets: its supervisors or its employees. */
export async function loadAssetPeople(input: unknown): Promise<ActionResult<Option[]>> {
  const values = record(input);
  const site = text(values.site, 64);
  const access = await opsSession("assetAssign");
  if (refused(access)) return access;
  if (!OBJECT_ID.test(site)) return ok([]);
  const result =
    values.target === "employee"
      ? await opsApi(access, "/gaurd/guard-list", { query: { page: 1, limit: 500, isActive: 1, isPermission: true, siteId: site } })
      : await opsApi(access, "/site-supervisor/list", { query: { page: 1, limit: 500, isActive: 1, siteId: site } });
  if (!result.ok) return result;
  return ok(toOptions(result.data));
}

/** Other assets in the company's store, to give out together with this one. */
export async function loadAvailableAssets(): Promise<ActionResult<Option[]>> {
  const access = await opsSession("assetAssign");
  if (refused(access)) return access;
  const result = await opsApi(access, "/assets", { query: { page: 1, limit: 200, status: 1, isActive: 1 } });
  if (!result.ok) return result;
  return ok(
    arr(result.data)
      .map((row) => toAsset(row, ""))
      .filter((asset) => canGive(asset))
      .map((asset) => ({ value: asset.id, label: asset.serial ? `${asset.name} (${asset.serial})` : asset.name })),
  );
}

/** POST or PUT /assets/categories. */
export async function saveAssetCategory(input: unknown): Promise<ActionResult> {
  const { t } = await actionContext();
  const values = record(input);
  const id = text(values.id, 64);
  if (id && !OBJECT_ID.test(id)) return failWith(t("ops.assets.categoryNotFound"));
  const access = await opsSession(id ? "assetCategoryEdit" : "assetCategoryAdd");
  if (refused(access)) return access;
  const checked = categorySchema.safeParse({ title: text(values.title, 200) });
  if (!checked.success) return failFields(fieldMessages(checked.error.issues, t));
  const title = checked.data.title.trim();
  const result = await opsApi(access, "/assets/categories", { method: id ? "PUT" : "POST", body: id ? { _id: id, title } : { title } });
  if (!result.ok) return result;
  refresh();
  return ok(null, t(id ? "ops.assets.categorySaved" : "ops.assets.categoryAdded", { name: title }));
}

/** PATCH /assets/categories/status?categoryId=: switch a category on or off. */
export async function toggleAssetCategory(input: unknown): Promise<ActionResult> {
  const { t } = await actionContext();
  const id = text(record(input).id, 64);
  if (!OBJECT_ID.test(id)) return failWith(t("ops.assets.categoryNotFound"));
  const access = await opsSession("assetCategoryEdit");
  if (refused(access)) return access;
  const result = await opsApi(access, "/assets/categories/status", { method: "PATCH", query: { categoryId: id } });
  if (!result.ok) return result;
  refresh();
  const category = toCategory(result.data);
  return ok(null, category.id && !category.active ? t("ops.assets.categoryOff") : t("ops.assets.categoryChanged"));
}
