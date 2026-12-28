/**
 * Batch W4 routes: news, announcements and policies (list, add or edit, delete, status), company
 * role templates, policy templates, notifications and emails (send, resend, history, roles),
 * website pages (get and save) and incident types (list, add, edit, status). Same paths, query
 * names, bodies, answers and errors as the backend controllers.
 */
import { fail, UserType } from "../lib/helpers.mjs";

import { paging, pattern } from "./companies.mjs";

const ADMINS = [UserType.ADMIN, UserType.SUB_ADMIN];
const OBJECT_ID = /^[a-f0-9]{24}$/i;
const LANGS = ["en", "ar", "hi", "ur"];
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64",
);
const PDF = Buffer.from("%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n");

let counter = 0;
/** A new 24-character id: prefix, time, counter. */
const newId = (prefix) => {
  counter += 1;
  const tail = 24 - prefix.length - 12;
  return `${prefix}${Date.now().toString(16).padStart(12, "0").slice(-12)}${counter.toString(16).padStart(tail, "0").slice(-tail)}`;
};
const newest = (a, b) => String(b.createdAt).localeCompare(String(a.createdAt)) || String(b._id).localeCompare(String(a._id));

/** The stored sample attachments answer like the storage (state.files is emptied on reset). */
function ensureSampleFiles(ctx) {
  for (const key of ctx.db.contentSampleFiles ?? []) {
    if (!ctx.state.files.has(key)) {
      ctx.state.files.set(key, key.endsWith(".pdf") ? { type: "application/pdf", body: PDF } : { type: "image/png", body: PNG });
    }
  }
}

function userName(db, id) {
  const user = db.users.find((entry) => entry._id === id);
  return user ? { _id: user._id, name: user.name, email: user.email, userType: user.userType } : null;
}

function roleNameMap(db) {
  return Object.fromEntries((db.roleTemplates ?? []).map((role) => [role.roleCode, role.defaultName]));
}

/* ---------------------------------------------------------------------------------------------- */
/* News, announcements, policies                                                                  */
/* ---------------------------------------------------------------------------------------------- */

const kinds = {
  news: {
    table: "news",
    list: "/news/get-news",
    save: "/news/add-update-news",
    remove: "/news/delete-news",
    status: "/news/news-status",
    idParam: "newsId",
    listKey: "admin_news_create_list",
    saveKeys: ["admin_add_news", "admin_edit_news"],
    removeKey: "admin_delete_news",
    statusKey: "admin_status_news",
    m: {
      created: "news.News_created",
      updated: "news.News_updated",
      deleted: "news.News_deleted",
      activated: "news.News_activated",
      deactivated: "news.News_deactivated",
      notFound: "news.News_not_found",
      invalid: "news.Invalid_news_id",
      required: "news.Title_and_description_are_required",
    },
    allLanguages: false,
  },
  announcements: {
    table: "announcements",
    list: "/announcements/get-announcements",
    save: "/announcements/add-update-announcement",
    remove: "/announcements/delete-announcement",
    status: "/announcements/announcement-status",
    idParam: "announcementId",
    listKey: "admin_announcement_create_list",
    saveKeys: ["admin_add_announcement", "admin_edit_announcement"],
    removeKey: "admin_delete_announcement",
    statusKey: "admin_status_announcement",
    m: {
      created: "announcement.Announcement_created",
      updated: "announcement.Announcement_updated",
      deleted: "announcement.Announcement_deleted",
      activated: "announcement.Announcement_activated",
      deactivated: "announcement.Announcement_deactivated",
      notFound: "announcement.Announcement_not_found",
      invalid: "announcement.Invalid_announcement_id",
      required: "announcement.Title_and_description_are_required",
    },
    allLanguages: true,
  },
  policies: {
    table: "policies",
    list: "/policies/get-policies",
    save: "/policies/add-update-policy",
    remove: "/policies/delete-policy",
    status: "/policies/policy-status",
    idParam: "policyId",
    listKey: "admin_policy_List",
    saveKeys: ["admin_add_policy", "admin_edit_policy"],
    removeKey: "admin_delete_policy",
    statusKey: "admin_policy_status",
    // The backend's policy messages are wrong or missing (inventory §5): kept as they are.
    m: {
      created: "Policy template created successfully",
      updated: "Policy template updated successfully",
      deleted: "policy.Policy_deleted",
      activated: "policy.Policy_activated",
      deactivated: "policy.Policy_deactivated",
      notFound: "policy.Policy_not_found",
      invalid: "policy.Policy_id_required",
      required: "policy.Title_and_description_are_required",
    },
    allLanguages: true,
  },
};

const firstFilled = (value) =>
  typeof value === "object" && value !== null
    ? Object.values(value).find((text) => typeof text === "string" && text.trim() !== "")
    : typeof value === "string" && value.trim()
      ? value
      : undefined;

/** newsValidator / announcementValidator / policyValidator. */
export function validatePost(ctx) {
  const body = ctx.body;
  const errors = {};
  const title = firstFilled(body.title);
  if (title === undefined) errors.title = ctx.t("validation.title_required");
  else if (title.length < 2) errors.title = ctx.t("validation.title_min");
  else if (title.length > 255) errors.title = ctx.t("validation.title_max");
  const description = firstFilled(body.description);
  if (description === undefined) errors.description = ctx.t("validation.description_required");
  else if (description.length < 2) errors.description = ctx.t("validation.description_min_length");
  if (![3, 5, 6, 8].includes(Number(body.targetType))) errors.targetType = ctx.t("validation.target_type_required");
  else if (Number(body.targetType) === 3 && body.targetOwner !== true && !(Array.isArray(body.roleCodes) && body.roleCodes.length)) {
    errors.targetOwner = ctx.t("validation.company_target_audience_required");
  }
  if (Object.keys(errors).length > 0) fail(422, errors);
}

export function toDocuments(list) {
  if (!Array.isArray(list)) return null;
  return list
    .map((doc) => {
      const fileUrl = String(doc?.path || doc?.fileUrl || doc?.url || "");
      if (!fileUrl) return null;
      return {
        name: String(doc.name ?? ""),
        fileUrl,
        fileType: String(doc.type ?? ""),
        fileSize: Number(doc.size) || 0,
        thumbnail: String(doc.thumbnail ?? ""),
      };
    })
    .filter(Boolean);
}

function postRow(db, kind, row) {
  const names = roleNameMap(db);
  const template = kind === "policies" && row.policyTemplate ? db.policyTemplates.find((entry) => entry._id === row.policyTemplate) : null;
  return {
    _id: row._id,
    title: row.title,
    description: row.description,
    targetType: row.targetType,
    targetOwner: row.targetOwner,
    roleCodes: [5, 6, 8].includes(row.targetType) ? [] : (row.roleCodes ?? []).map((code) => names[code] ?? code),
    roleIds: [],
    status: row.status,
    createdBy: userName(db, row.createdBy),
    createdByType: 1,
    companyId: null,
    document: row.document ?? [],
    ...(kind === "policies" ? { policyTemplate: template ? { _id: template._id, title: template.title } : null } : {}),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function postRoutes(kind) {
  const config = kinds[kind];
  const table = (db) => {
    db[config.table] ??= [];
    return db[config.table];
  };
  const find = (ctx) => {
    const id = String(ctx.query[config.idParam] ?? "");
    if (!OBJECT_ID.test(id)) fail(400, ctx.t(config.m.invalid));
    const row = table(ctx.db).find((entry) => entry._id === id && entry.isDeleted === 0);
    if (!row) fail(404, ctx.t(config.m.notFound));
    return row;
  };
  return [
    {
      method: "GET",
      path: config.list,
      auth: ADMINS,
      permissions: { [UserType.SUB_ADMIN]: [config.listKey] },
      handler(ctx) {
        ensureSampleFiles(ctx);
        const search = String(ctx.query.search ?? "").trim();
        const regex = search ? pattern(search) : null;
        const status = String(ctx.query.status ?? "all").trim();
        const visibleTo = ctx.query.visibleTo ? Number(ctx.query.visibleTo) : undefined;
        const rows = table(ctx.db)
          .filter((row) => row.isDeleted === 0)
          .filter((row) => !regex || regex.test(row.title?.en ?? "") || regex.test(row.description?.en ?? ""))
          .filter((row) => status === "all" || status === "" || String(row.status) === status)
          .filter((row) => visibleTo === undefined || row.targetType === visibleTo)
          .sort(newest);
        const page = Number(ctx.query.page) || 1;
        const limit = Number(ctx.query.limit) || 10;
        const data = rows.slice((page - 1) * limit, page * limit).map((row) => postRow(ctx.db, kind, row));
        const totalPages = Math.ceil(rows.length / limit);
        return {
          message: "news.News_retrieved",
          data,
          meta: { total: rows.length, page, limit, totalPages, hasNextPage: page < totalPages, hasPreviousPage: page > 1 },
        };
      },
    },
    {
      method: "POST",
      path: config.save,
      auth: ADMINS,
      permissions: { [UserType.SUB_ADMIN]: config.saveKeys },
      anyPermission: true,
      handler(ctx) {
        validatePost(ctx);
        const body = ctx.body;
        const title = body.title ?? {};
        const description = body.description ?? {};
        if (config.allLanguages) {
          for (const lang of LANGS) {
            if (!String(title[lang] ?? "").trim() || !String(description[lang] ?? "").trim()) fail(400, ctx.t(config.m.required));
          }
        } else if (!String(title.en ?? "").trim() || !String(description.en ?? "").trim()) {
          fail(400, ctx.t(config.m.required));
        }
        const targetType = Number(body.targetType);
        const company = targetType === 3;
        const roleCodes = company && Array.isArray(body.roleCodes) ? body.roleCodes.filter((code) => typeof code === "string" && code.trim()) : [];
        const documents = toDocuments(body.document ?? body.documents);
        const now = new Date().toISOString();
        if (body._id) {
          if (!OBJECT_ID.test(String(body._id))) fail(400, ctx.t(config.m.invalid));
          const row = table(ctx.db).find((entry) => entry._id === body._id && entry.isDeleted === 0);
          if (!row) fail(404, ctx.t(config.m.notFound));
          Object.assign(row, {
            title: Object.fromEntries(LANGS.map((lang) => [lang, String(title[lang] ?? "")])),
            description: Object.fromEntries(LANGS.map((lang) => [lang, String(description[lang] ?? "")])),
            targetOwner: company ? body.targetOwner === true : false,
            roleCodes,
            updatedAt: now,
          });
          if (kind === "policies" && body.policyTemplate) row.policyTemplate = String(body.policyTemplate);
          if (documents) row.document = documents;
          return { message: config.m.updated, data: postRow(ctx.db, kind, row) };
        }
        const row = {
          _id: newId("6b9"),
          title: Object.fromEntries(LANGS.map((lang) => [lang, String(title[lang] ?? "")])),
          description: Object.fromEntries(LANGS.map((lang) => [lang, String(description[lang] ?? "")])),
          targetType,
          targetOwner: company ? body.targetOwner === true : false,
          roleCodes,
          status: 1,
          createdBy: ctx.user._id,
          document: documents ?? [],
          isDeleted: 0,
          createdAt: now,
          updatedAt: now,
          ...(kind === "policies" ? { policyTemplate: body.policyTemplate ? String(body.policyTemplate) : null } : {}),
        };
        table(ctx.db).push(row);
        return { message: config.m.created, data: postRow(ctx.db, kind, row) };
      },
    },
    {
      method: "DELETE",
      path: config.remove,
      auth: ADMINS,
      permissions: { [UserType.SUB_ADMIN]: [config.removeKey] },
      handler(ctx) {
        const row = find(ctx);
        row.isDeleted = 1;
        return { message: config.m.deleted };
      },
    },
    {
      method: "PATCH",
      path: config.status,
      auth: ADMINS,
      permissions: { [UserType.SUB_ADMIN]: [config.statusKey] },
      handler(ctx) {
        const row = find(ctx);
        row.status = row.status === 1 ? 2 : 1;
        return { message: row.status === 1 ? config.m.activated : config.m.deactivated, data: postRow(ctx.db, kind, row) };
      },
    },
  ];
}

/* ---------------------------------------------------------------------------------------------- */
/* Notifications and emails                                                                       */
/* ---------------------------------------------------------------------------------------------- */

const SEND_TYPES = ["company", "site_management", "site_supervisor", "guard"];

/** How many people a target reaches in the practice data (the backend counts real accounts). */
function recipientsFor(db, body) {
  const companies = db.users.filter((user) => user.userType === UserType.COMPANY && user.isDeleted === 0).length || 12;
  switch (body.targetType) {
    case "company":
      return (body.targetOwner === true ? companies : 0) + (Array.isArray(body.roleIds) ? body.roleIds.length * 3 : 0);
    case "guard":
      return (db.guards ?? []).length || 48;
    case "site_supervisor":
      return (db.siteSupervisors ?? []).length || 9;
    case "site_management":
      return 6;
    default:
      return 0;
  }
}

function selectedTargets(db, body) {
  const names = Object.fromEntries((db.roleTemplates ?? []).map((role) => [role.roleCode, role.defaultName]));
  if (body.targetType === "company") {
    return [
      ...(body.targetOwner === true ? [{ id: "__company_owner__", name: "Company Owner" }] : []),
      ...(body.roleIds ?? []).map((code) => ({ id: code, name: names[code] ?? code })),
    ];
  }
  if (body.targetType === "guard") return [{ id: "__all_guards__", name: "Employee" }];
  if (body.targetType === "site_supervisor") return [{ id: "__all_sites__", name: "All Site Supervisors" }];
  return [];
}

/** sendNotificationCreateValidator / sendEmailCreateValidator (paths as the backend joins them). */
export function validateSend(ctx, { head, headMin, headMax, bodyMin, bodyMax, plain }) {
  const body = ctx.body;
  const errors = {};
  const contents = typeof body.contents === "object" && body.contents !== null ? body.contents : {};
  for (const lang of LANGS) {
    const item = contents[lang] ?? {};
    const headText = String(item[head] ?? "").trim();
    const text = String(item.description ?? "").trim();
    const textLength = plain ? text.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim().length : text.length;
    if (!headText) errors[`contents.${lang}.${head}`] = ctx.t("validation.title_required");
    else if (headText.length < headMin) errors[`contents.${lang}.${head}`] = ctx.t("validation.title_min");
    else if (headText.length > headMax) errors[`contents.${lang}.${head}`] = ctx.t("validation.title_max");
    if (!text) errors[`contents.${lang}.description`] = ctx.t("validation.description_required");
    else if (textLength < bodyMin) errors[`contents.${lang}.description`] = ctx.t("validation.description_min_length");
    else if (textLength > bodyMax) errors[`contents.${lang}.description`] = ctx.t("validation.description_required");
  }
  if (!SEND_TYPES.includes(body.targetType)) errors.targetType = ctx.t("validation.target_type_required");
  else if (body.targetType === "company" && body.targetOwner !== true && !(Array.isArray(body.roleIds) && body.roleIds.length)) {
    errors.targetOwner = ctx.t("validation.company_target_audience_required");
  }
  if (Object.keys(errors).length > 0) fail(422, errors);
}

function historyFilter(ctx, rows, fields) {
  const search = String(ctx.query.search ?? "").trim();
  const regex = search ? pattern(search) : null;
  const target = String(ctx.query.targetType ?? ctx.query.visibleTo ?? "").trim().toLowerCase();
  const from = /^\d{4}-\d{2}-\d{2}$/.test(String(ctx.query.fromDate ?? "")) ? `${ctx.query.fromDate}T00:00:00.000Z` : "";
  const to = /^\d{4}-\d{2}-\d{2}$/.test(String(ctx.query.toDate ?? "")) ? `${ctx.query.toDate}T23:59:59.999Z` : "";
  return rows
    .filter((row) => row.senderId === ctx.user._id)
    .filter((row) => !SEND_TYPES.includes(target) || row.targetType === target || (target === "site_supervisor" && row.targetType === "site"))
    .filter((row) => (!from || row.createdAt >= from) && (!to || row.createdAt <= to))
    .filter((row) => !regex || fields.some((field) => regex.test(String(field(row) ?? ""))))
    .sort(newest);
}

function sendRoutes() {
  return [
    {
      method: "GET",
      path: "/send-notification/roles",
      auth: ADMINS,
      permissions: {
        [UserType.SUB_ADMIN]: ["admin_send_notification_list", "admin_send_notification_add", "admin_send_email_list", "admin_send_email_add"],
      },
      anyPermission: true,
      handler(ctx) {
        return {
          message: "send_notification.Roles_fetched",
          data: (ctx.db.roleTemplates ?? []).map((role) => ({ _id: role.roleCode, roleName: role.defaultName, roleCode: role.roleCode })),
        };
      },
    },
    {
      method: "POST",
      path: "/send-notification/send",
      auth: ADMINS,
      permissions: { [UserType.SUB_ADMIN]: ["admin_send_notification_add"] },
      handler(ctx) {
        validateSend(ctx, { head: "title", headMin: 5, headMax: 100, bodyMin: 10, bodyMax: 500, plain: false });
        const count = recipientsFor(ctx.db, ctx.body);
        if (count === 0) fail(400, ctx.t("send_notification.No_recipients"));
        const row = {
          _id: newId("6b5"),
          senderId: ctx.user._id,
          notificationType: "SEND_NOTIFICATION",
          contents: ctx.body.contents,
          targetType: ctx.body.targetType,
          targetOwner: ctx.body.targetOwner === true,
          selectedTargets: selectedTargets(ctx.db, ctx.body),
          recipientIds: Array.from({ length: count }, (_, n) => `6c00000000000000000${(n + 1).toString(16).padStart(5, "0")}`),
          createdAt: new Date().toISOString(),
        };
        ctx.db.sentNotifications.push(row);
        return { message: "send_notification.Notification_sent", data: { sentCount: count, notificationId: row._id } };
      },
    },
    {
      method: "POST",
      path: "/send-notification/resend",
      auth: ADMINS,
      permissions: { [UserType.SUB_ADMIN]: ["admin_send_notification_add"] },
      handler(ctx) {
        const id = String(ctx.body.notificationId ?? "");
        const original = ctx.db.sentNotifications.find((row) => row._id === id && row.senderId === ctx.user._id);
        if (!original) fail(404, ctx.t("send_notification.Notification_not_found"));
        const row = { ...structuredClone(original), _id: newId("6b5"), createdAt: new Date().toISOString() };
        ctx.db.sentNotifications.push(row);
        return { message: "send_notification.Notification_resent", data: { sentCount: row.recipientIds.length, notificationId: row._id } };
      },
    },
    {
      method: "GET",
      path: "/send-notification/list",
      auth: ADMINS,
      permissions: { [UserType.SUB_ADMIN]: ["admin_send_notification_list"] },
      handler(ctx) {
        const rows = historyFilter(ctx, ctx.db.sentNotifications ?? [], [
          (row) => row.contents?.en?.title,
          (row) => row.contents?.en?.description,
        ]);
        const { data, meta } = paging({ page: ctx.query.page || "1", limit: ctx.query.limit || "10" }, rows);
        return {
          message: "send_notification.List_fetched",
          data: data.map((row) => ({
            _id: row._id,
            contents: row.contents,
            title: row.contents?.en?.title ?? "",
            description: row.contents?.en?.description ?? "",
            createdAt: row.createdAt,
            recipientCount: row.recipientIds.length,
            recipients: [],
            targetType: row.targetType,
            targetOwner: row.targetOwner,
            selectedTargets: row.selectedTargets,
          })),
          meta,
        };
      },
    },
    {
      method: "POST",
      path: "/send-email/send",
      auth: ADMINS,
      permissions: { [UserType.SUB_ADMIN]: ["admin_send_email_add"] },
      async handler(ctx) {
        validateSend(ctx, { head: "subject", headMin: 5, headMax: 200, bodyMin: 10, bodyMax: 5000, plain: true });
        const attachments = Array.isArray(ctx.body.attachments) ? ctx.body.attachments : [];
        if (attachments.some((file) => !file?.path || !file?.fileName || String(file.fileName).length > 255)) {
          fail(400, ctx.t("send_email.Invalid_attachment"));
        }
        const count = recipientsFor(ctx.db, ctx.body);
        if (count === 0) fail(400, ctx.t("send_email.No_recipients"));
        // The backend sends one email after the other before it answers.
        await new Promise((resolve) => setTimeout(resolve, 600));
        const skipped = ctx.body.targetType === "guard" ? 2 : 0;
        const row = {
          _id: newId("6b6"),
          senderId: ctx.user._id,
          contents: ctx.body.contents,
          targetType: ctx.body.targetType,
          targetOwner: ctx.body.targetOwner === true,
          selectedTargets: selectedTargets(ctx.db, ctx.body),
          attachments: attachments.map((file) => ({
            path: file.path,
            fileName: file.fileName,
            mimeType: file.mimeType,
            size: file.size,
            thumbnail: file.thumbnail ?? "",
          })),
          recipientIds: Array.from({ length: count }, (_, n) => `6c00000000000000000${(n + 1).toString(16).padStart(5, "0")}`),
          sentCount: count - skipped,
          skippedCount: skipped,
          failedCount: 0,
          createdAt: new Date().toISOString(),
        };
        ctx.db.sentEmails.push(row);
        return {
          message: "send_email.Email_sent",
          data: { sentCount: row.sentCount, skippedCount: row.skippedCount, failedCount: 0, sendEmailId: row._id },
        };
      },
    },
    {
      method: "GET",
      path: "/send-email/list",
      auth: ADMINS,
      permissions: { [UserType.SUB_ADMIN]: ["admin_send_email_list"] },
      handler(ctx) {
        ensureSampleFiles(ctx);
        const rows = historyFilter(ctx, ctx.db.sentEmails ?? [], [
          (row) => row.contents?.en?.subject,
          (row) => row.contents?.en?.description,
        ]);
        const { data, meta } = paging({ page: ctx.query.page || "1", limit: ctx.query.limit || "10" }, rows);
        return {
          message: "send_email.List_fetched",
          data: data.map((row) => ({
            _id: row._id,
            contents: row.contents,
            subject: row.contents?.en?.subject ?? "",
            description: row.contents?.en?.description ?? "",
            attachments: row.attachments,
            createdAt: row.createdAt,
            recipientCount: row.recipientIds.length,
            recipients: [],
            sentCount: row.sentCount,
            skippedCount: row.skippedCount,
            failedCount: row.failedCount,
            targetType: row.targetType,
            targetOwner: row.targetOwner,
            selectedTargets: row.selectedTargets,
          })),
          meta,
        };
      },
    },
  ];
}

/* ---------------------------------------------------------------------------------------------- */
/* Templates, website pages, incident types                                                       */
/* ---------------------------------------------------------------------------------------------- */

const INCIDENT_NAME = /^[\p{L}\p{N} .\-_]+$/u;

function validateIncident(ctx) {
  const title = typeof ctx.body.title === "object" && ctx.body.title !== null ? ctx.body.title : {};
  const errors = {};
  for (const lang of LANGS) {
    const value = String(title[lang] ?? "").trim();
    if (!value) errors[`title.${lang}`] = ctx.t("incident_type.title_required");
    else if (value.length < 2) errors[`title.${lang}`] = ctx.t("incident_type.title_min");
    else if (value.length > 50) errors[`title.${lang}`] = ctx.t("incident_type.title_max");
    else if (!INCIDENT_NAME.test(value)) errors[`title.${lang}`] = ctx.t("incident_type.title_format");
  }
  if (Object.keys(errors).length > 0) fail(422, errors);
  return Object.fromEntries(LANGS.map((lang) => [lang, String(title[lang]).trim()]));
}

const otherRoutes = [
  {
    method: "GET",
    path: "/role/role-templates",
    auth: ADMINS,
    handler(ctx) {
      return { message: "role.Role_templates", data: ctx.db.roleTemplates ?? [] };
    },
  },
  {
    method: "GET",
    path: "/policy-templates/get-policies",
    auth: ADMINS,
    handler(ctx) {
      const search = String(ctx.query.search ?? "").trim();
      const regex = search ? pattern(search) : null;
      const rows = (ctx.db.policyTemplates ?? [])
        .filter((row) => row.isDeleted === 0)
        .filter((row) => !regex || LANGS.some((lang) => regex.test(row.title?.[lang] ?? "")) || regex.test(row.policyCode))
        .sort(newest);
      const page = Number(ctx.query.page) || 1;
      const limit = Number(ctx.query.limit) || 10;
      return {
        message: "policy.Policy_list",
        data: rows.slice((page - 1) * limit, page * limit).map(({ _id, title, policyCode }) => ({ _id, title, policyCode })),
        meta: { page, perPage: limit, total: rows.length },
      };
    },
  },
  {
    method: "GET",
    path: "/cms/get-cms",
    auth: ADMINS,
    permissions: { [UserType.SUB_ADMIN]: ["admin_cms_page_view"] },
    handler(ctx) {
      const type = Number(ctx.query.type);
      const row = (ctx.db.cmsPages ?? []).find((entry) => entry.type === type);
      if (!row) return { message: "cms.Cms_retrieved", data: {} };
      const lang = ctx.query.lang;
      if (lang && LANGS.includes(lang)) return { message: "cms.Cms_retrieved", data: { description: row.descriptions[lang]?.description ?? "" } };
      return { message: "cms.Cms_retrieved", data: row.descriptions };
    },
  },
  {
    method: "POST",
    path: "/cms/add-cms",
    auth: ADMINS,
    permissions: { [UserType.SUB_ADMIN]: ["admin_cms_page_view", "admin_cms_update"] },
    handler(ctx) {
      const type = ctx.body.type;
      const descriptions = typeof ctx.body.descriptions === "object" && ctx.body.descriptions !== null ? ctx.body.descriptions : {};
      const errors = {};
      if (![1, 2, 3].includes(type)) errors.type = ctx.t("validation.type_invalid");
      for (const lang of LANGS) {
        const html = String(descriptions[lang] ?? "").trim();
        const text = html.replace(/<[^>]*>/g, "").replace(/&nbsp;/gi, " ").trim();
        const image = /<img\b[^>]*\bsrc\s*=\s*["']?[^"'\s>]+/i.test(html);
        if (!text && !image) errors[`descriptions.${lang}`] = ctx.t("validation.description_required");
        else if (text.length > 5000) errors[`descriptions.${lang}`] = ctx.t("validation.cms_description_max");
      }
      if (Object.keys(errors).length > 0) fail(422, errors);
      ctx.db.cmsPages ??= [];
      let row = ctx.db.cmsPages.find((entry) => entry.type === type);
      if (!row) {
        row = { type, userId: ctx.user._id, descriptions: {} };
        ctx.db.cmsPages.push(row);
      }
      row.descriptions = Object.fromEntries(LANGS.map((lang) => [lang, { description: String(descriptions[lang]).trim() }]));
      return { message: "cms.Term_and_condition_updated" };
    },
  },
  {
    method: "GET",
    path: "/incident-types",
    auth: ADMINS,
    permissions: { [UserType.SUB_ADMIN]: ["admin_incident_type_list"] },
    handler(ctx) {
      const search = String(ctx.query.search ?? "").trim();
      const regex = search ? pattern(search) : null;
      const isActive = Number(ctx.query.isActive);
      const rows = (ctx.db.incidentTypes ?? [])
        .filter((row) => !regex || LANGS.some((lang) => regex.test(row.title?.[lang] ?? "")))
        .filter((row) => ![1, 2].includes(isActive) || row.isActive === isActive)
        .sort((a, b) => String(a.title.en).localeCompare(String(b.title.en)));
      const page = Number(ctx.query.page) || 1;
      const limit = Number(ctx.query.limit) || 10;
      return {
        message: "incident_type.list_retrieved",
        data: rows.slice((page - 1) * limit, page * limit).map(({ _id, title, isActive: active }) => ({ _id, title, isActive: active })),
        meta: { total: rows.length, page, limit },
      };
    },
  },
  {
    method: "POST",
    path: "/incident-types",
    auth: ADMINS,
    permissions: { [UserType.SUB_ADMIN]: ["admin_incident_type_add"] },
    handler(ctx) {
      const title = validateIncident(ctx);
      if (ctx.db.incidentTypes.some((row) => row.title.en.toLowerCase() === title.en.toLowerCase())) {
        fail(422, { "title.en": ctx.t("incident_type.already_exists") });
      }
      ctx.db.incidentTypes.push({ _id: newId("6b7"), title, isActive: 1, createdAt: new Date().toISOString() });
      return { message: "incident_type.created" };
    },
  },
  {
    method: "PUT",
    path: "/incident-types",
    auth: ADMINS,
    permissions: { [UserType.SUB_ADMIN]: ["admin_incident_type_update"] },
    handler(ctx) {
      const id = String(ctx.body._id ?? "");
      if (!OBJECT_ID.test(id)) fail(422, { _id: ctx.t("incident_type.id_invalid") });
      const title = validateIncident(ctx);
      const row = ctx.db.incidentTypes.find((entry) => entry._id === id);
      if (!row) fail(404, ctx.t("incident_type.not_found"));
      if (ctx.db.incidentTypes.some((entry) => entry._id !== id && entry.title.en.toLowerCase() === title.en.toLowerCase())) {
        fail(422, { "title.en": ctx.t("incident_type.already_exists") });
      }
      row.title = title;
      return { message: "incident_type.updated" };
    },
  },
  {
    method: "PATCH",
    path: "/incident-types/status",
    auth: ADMINS,
    permissions: { [UserType.SUB_ADMIN]: ["admin_incident_type_update"] },
    handler(ctx) {
      const id = String(ctx.query.typeId ?? "");
      if (!OBJECT_ID.test(id)) fail(400, ctx.t("incident_type.id_invalid"));
      const row = ctx.db.incidentTypes.find((entry) => entry._id === id);
      if (!row) fail(404, ctx.t("incident_type.not_found"));
      if (row.isActive === 1 && (ctx.db.incidentTypesInUse ?? []).includes(id)) fail(400, ctx.t("incident_type.in_use"));
      row.isActive = row.isActive === 1 ? 2 : 1;
      return { message: row.isActive === 1 ? "incident_type.activated" : "incident_type.deactivated" };
    },
  },
];

const routes = [...postRoutes("news"), ...postRoutes("announcements"), ...postRoutes("policies"), ...sendRoutes(), ...otherRoutes];

export default routes;
