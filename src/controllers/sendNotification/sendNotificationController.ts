import { Request, Response } from "express";
import mongoose from "mongoose";
import moment from "moment-timezone";
import { StatusCodes } from "http-status-codes";
import { NotificationType, UserType } from "../../utils/enum";
import { UserPayload } from "../../utils/interface/user";
import {
  prepareErrorResponse,
  preparePaginationResponse,
  prepareSuccessResponse,
} from "../../utils/handler/responseHandler";
import { throwError } from "../../utils/handler/errorHandler";
import { getCompanyId } from "../../utils/helper/userHelper";
import { DEFAULT_ROLE_TEMPLATES } from "../../utils/helper/roleHelper";
import { languages } from "../../i18n/i18n";
import {
  FCM_BROADCAST_TOPICS,
  firebaseNotification,
  firebaseNotificationToTopic,
  getNotification,
} from "../../utils/helper/notificationHelper";
import { emitNotificationToUser } from "../../utils/helper/socketHelper";
import { User } from "../../models/userModel";
import { Role } from "../../models/roleModel";
import { Notification } from "../../models/notificationModel";

const FALLBACK_LANG = "en";
const COMPANY_OWNER_TARGET_ID = "__company_owner__";
const GUARD_ALL_TARGET_ID = "__all_guards__";
const SITE_ALL_TARGET_ID = "__all_sites__";

const isCompanyActor = (userType: number) =>
  userType === UserType.COMPANY || userType === UserType.COMPANY_ROLE;

const isAdminActor = (userType: number) =>
  userType === UserType.ADMIN || userType === UserType.SUB_ADMIN;

const TEMPLATE_ROLE_CODES: string[] = DEFAULT_ROLE_TEMPLATES.map((t) => t.roleCode);

type LocalizedContent = { title: string; description: string };
type ContentsMap = Record<string, LocalizedContent>;
type SendTargetType = "company" | "site_management" | "site_supervisor" | "guard";

const SITE_TARGET_TYPES: SendTargetType[] = ["site_management", "site_supervisor"];

function isSiteTargetType(targetType: string): targetType is SendTargetType {
  return (SITE_TARGET_TYPES as readonly string[]).includes(targetType);
}

function normalizeSendTargetType(targetType?: string | null): SendTargetType | undefined {
  if (!targetType) return undefined;
  // Older records used "site"; treat them as site supervisor.
  if (targetType === "site") return "site_supervisor";
  if (["company", "site_management", "site_supervisor", "guard"].includes(targetType)) {
    return targetType as SendTargetType;
  }
  return undefined;
}

function resolveSiteUserType(targetType: SendTargetType): number {
  if (targetType === "site_management") return UserType.SITE_MANAGEMENT;
  return UserType.SITE_SUPERVISOR;
}

type RecipientUser = {
  _id: mongoose.Types.ObjectId;
  language?: string;
};

function uniqueRecipients(recipients: RecipientUser[]): RecipientUser[] {
  const seen = new Set<string>();
  return recipients.filter((r) => {
    const id = String(r._id);
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}

function normalizeUserLanguage(language?: string | null): string {
  if (language && languages.includes(language)) return language;
  return FALLBACK_LANG;
}

function resolveContentForLanguage(
  contents: ContentsMap,
  language?: string | null
): { lang: string; title: string; description: string } {
  const preferred = normalizeUserLanguage(language);
  const pick =
    contents[preferred] ||
    contents[FALLBACK_LANG] ||
    Object.values(contents).find((c) => c?.title && c?.description);

  if (!pick?.title || !pick?.description) {
    throwError("send_notification.No_content", StatusCodes.BAD_REQUEST);
  }

  const usedLang = contents[preferred]
    ? preferred
    : contents[FALLBACK_LANG]
      ? FALLBACK_LANG
      : Object.keys(contents).find((k) => contents[k]?.title && contents[k]?.description) ||
        FALLBACK_LANG;

  return {
    lang: usedLang,
    title: String(pick?.title || "").trim(),
    description: String(pick?.description || "").trim(),
  };
}

async function resolveRoleRecipients(req: Request, roleIds: string[]): Promise<RecipientUser[]> {
  const sender = req.user as UserPayload;
  if (!roleIds?.length) return [];

  const selectedCodes = roleIds.filter((id) => TEMPLATE_ROLE_CODES.includes(id));
  const selectedNames = DEFAULT_ROLE_TEMPLATES.filter((t) =>
    roleIds.includes(t.roleCode)
  ).map((t) => t.defaultName);

  const objectRoleIds = roleIds
    .filter(
      (id) =>
        mongoose.Types.ObjectId.isValid(id) && String(new mongoose.Types.ObjectId(id)) === id
    )
    .map((id) => new mongoose.Types.ObjectId(id));

  const orConditions: Record<string, unknown>[] = [];
  if (selectedCodes.length) orConditions.push({ roleCode: { $in: selectedCodes } });
  if (selectedNames.length) orConditions.push({ roleName: { $in: selectedNames } });
  if (objectRoleIds.length) orConditions.push({ _id: { $in: objectRoleIds } });

  if (!orConditions.length) return [];

  const roleQuery: Record<string, unknown> = {
    isDeleted: 0,
    status: 1,
    $or: orConditions,
  };

  if (isCompanyActor(sender.userType)) {
    roleQuery.userId = await getCompanyId(req);
  }

  const matchingRoleIds = (await Role.find(roleQuery).distinct("_id")) as mongoose.Types.ObjectId[];
  if (!matchingRoleIds.length) return [];

  const userQuery: Record<string, unknown> = {
    roleId: { $in: matchingRoleIds },
    isActive: 1,
    isDeleted: 0,
    _id: { $ne: new mongoose.Types.ObjectId(String(sender._id)) },
  };

  if (isCompanyActor(sender.userType)) {
    userQuery.companyId = await getCompanyId(req);
  }

  return (await User.find(userQuery).select("_id language").lean()) as RecipientUser[];
}

async function resolveSiteRecipients(
  req: Request,
  siteIds: string[],
  targetType: SendTargetType = "site_supervisor"
): Promise<RecipientUser[]> {
  const sender = req.user as UserPayload;
  const senderObjectId = new mongoose.Types.ObjectId(String(sender._id));
  const query: Record<string, unknown> = {
    userType: resolveSiteUserType(targetType),
    isActive: 1,
    isDeleted: 0,
  };

  if (isCompanyActor(sender.userType)) {
    query.companyId = await getCompanyId(req);
  }

  if (siteIds?.length) {
    query._id = {
      $in: siteIds
        .filter((id) => mongoose.Types.ObjectId.isValid(id))
        .map((id) => new mongoose.Types.ObjectId(id))
        .filter((id) => !id.equals(senderObjectId)),
    };
  } else {
    query._id = { $ne: senderObjectId };
  }

  return (await User.find(query).select("_id language").lean()) as RecipientUser[];
}

async function resolveOwnerRecipients(req: Request): Promise<RecipientUser[]> {
  const sender = req.user as UserPayload;
  if (!isAdminActor(sender.userType)) return [];

  const query: Record<string, unknown> = {
    userType: UserType.COMPANY,
    isActive: 1,
    isDeleted: 0,
    _id: { $ne: new mongoose.Types.ObjectId(String(sender._id)) },
  };

  return (await User.find(query).select("_id language").lean()) as RecipientUser[];
}

async function resolveGuardRecipients(req: Request, guardIds: string[] = []): Promise<RecipientUser[]> {
  const sender = req.user as UserPayload;
  const senderObjectId = new mongoose.Types.ObjectId(String(sender._id));
  const query: Record<string, unknown> = {
    userType: UserType.GUARD,
    isActive: 1,
    isDeleted: 0,
  };

  if (isCompanyActor(sender.userType)) {
    query.companyId = await getCompanyId(req);
  }

  if (guardIds?.length) {
    query._id = {
      $in: guardIds
        .filter((id) => mongoose.Types.ObjectId.isValid(id))
        .map((id) => new mongoose.Types.ObjectId(id))
        .filter((id) => !id.equals(senderObjectId)),
    };
  } else {
    query._id = { $ne: senderObjectId };
  }

  return (await User.find(query).select("_id language").lean()) as RecipientUser[];
}

function normalizeContentsMap(contents: unknown): ContentsMap {
  if (!contents) return {};
  if (contents instanceof Map) {
    return Object.fromEntries(contents.entries()) as ContentsMap;
  }
  if (typeof contents === "object") {
    return contents as ContentsMap;
  }
  return {};
}

async function dispatchSendNotification(
  req: Request,
  params: {
    contents: ContentsMap;
    targetType: SendTargetType;
    targetOwner?: boolean;
    roleIds?: string[];
    siteIds?: string[];
    guardIds?: string[];
  }
) {
  const sender = req.user as UserPayload;
  const { contents, targetType, roleIds = [], siteIds = [], guardIds = [] } = params;
  const companyScoped = isCompanyActor(sender.userType);

  const targetOwner =
    isAdminActor(sender.userType) && targetType === "company"
      ? Boolean(params.targetOwner)
      : false;

  let recipients: RecipientUser[] = [];
  let roleRecipients: RecipientUser[] = [];
  let ownerRecipients: RecipientUser[] = [];

  if (targetType === "company") {
    roleRecipients = roleIds.length ? await resolveRoleRecipients(req, roleIds) : [];
    ownerRecipients = targetOwner ? await resolveOwnerRecipients(req) : [];
    recipients = uniqueRecipients([...roleRecipients, ...ownerRecipients]);
  } else if (isSiteTargetType(targetType)) {
    // Company/supervisor must pick recipients; admin may broadcast to all of that type.
    recipients = await resolveSiteRecipients(
      req,
      companyScoped ? siteIds : siteIds.length ? siteIds : [],
      targetType
    );
  } else {
    recipients = await resolveGuardRecipients(
      req,
      companyScoped ? guardIds : guardIds.length ? guardIds : []
    );
  }

  if (!recipients.length) {
    throwError("send_notification.No_recipients", StatusCodes.BAD_REQUEST);
  }

  const fallback = resolveContentForLanguage(contents, FALLBACK_LANG);
  const recipientIds = recipients.map((r) => r._id);

  let selectedTargets: { id: string; name: string }[] = [];
  if (targetType === "company") {
    selectedTargets = roleIds.map((id) => {
      const tpl = DEFAULT_ROLE_TEMPLATES.find((t) => t.roleCode === id);
      return { id, name: tpl?.defaultName || id };
    });
    if (targetOwner) {
      selectedTargets = [
        { id: COMPANY_OWNER_TARGET_ID, name: "Company Owner" },
        ...selectedTargets,
      ];
    }
  } else if (isSiteTargetType(targetType)) {
    if (siteIds.length) {
      const sites = await User.find({
        _id: { $in: siteIds.map((id) => new mongoose.Types.ObjectId(id)) },
        userType: resolveSiteUserType(targetType),
      })
        .select("_id name email")
        .lean();
      selectedTargets = sites.map((s: any) => ({
        id: String(s._id),
        name: String(s.email || s.name || ""),
      }));
    } else {
      const allLabel =
        targetType === "site_management" ? "All Site Management" : "All Site Supervisors";
      selectedTargets = [{ id: SITE_ALL_TARGET_ID, name: allLabel }];
    }
  } else if (guardIds.length) {
    const guards = await User.find({
      _id: { $in: guardIds.map((id) => new mongoose.Types.ObjectId(id)) },
    })
      .select("_id name email")
      .lean();
    selectedTargets = guards.map((g: any) => ({
      id: String(g._id),
      name: String(g.email || g.name || ""),
    }));
  } else {
    selectedTargets = [{ id: GUARD_ALL_TARGET_ID, name: "Employee" }];
  }

  const created = await Notification.create({
    senderId: sender._id,
    senderType: sender.userType,
    recipientIds,
    targetType,
    targetOwner,
    selectedTargets,
    contents,
    message: fallback.description,
    notificationType: NotificationType.SEND_NOTIFICATION,
    readBy: [],
    deletedBy: [],
    isRead: false,
  });

  const payload = await getNotification(created._id);

  const isAdminBroadcast =
    isAdminActor(sender.userType) &&
    ((isSiteTargetType(targetType) && !siteIds.length) ||
      (targetType === "guard" && !guardIds.length) ||
      (targetType === "company" && targetOwner));

  const emitSockets = async (users: RecipientUser[]) => {
    await Promise.allSettled(
      users.map((recipient) =>
        emitNotificationToUser({
          userId: String(recipient._id),
          type: "new",
          payload,
        })
      )
    );
  };

  if (isAdminBroadcast && isSiteTargetType(targetType)) {
    // Site Management / Site Supervisor share the FCM "site" topic, so send
    // per-user to avoid notifying the other audience.
    for (const recipient of recipients) {
      const localized = resolveContentForLanguage(contents, recipient.language);
      await firebaseNotification(
        localized.title,
        localized.description,
        created,
        String(recipient._id),
        undefined,
        undefined
      );
    }
    await emitSockets(recipients);
  } else if (isAdminBroadcast && targetType === "guard") {
    // One FCM to all devices subscribed to "guard"
    await firebaseNotificationToTopic(
      fallback.title,
      fallback.description,
      created,
      FCM_BROADCAST_TOPICS.guard
    );
    await emitSockets(recipients);
  } else if (isAdminBroadcast && targetType === "company" && targetOwner) {
    // One FCM to all company owners subscribed to "company"
    await firebaseNotificationToTopic(
      fallback.title,
      fallback.description,
      created,
      FCM_BROADCAST_TOPICS.company
    );
    // Selected company roles still go per-user (not on company topic)
    for (const recipient of roleRecipients) {
      const localized = resolveContentForLanguage(contents, recipient.language);
      await firebaseNotification(
        localized.title,
        localized.description,
        created,
        String(recipient._id),
        undefined,
        undefined
      );
    }
    await emitSockets(recipients);
  } else {
    // Targeted send (specific sites/guards/roles) — keep per-user topics
    for (const recipient of recipients) {
      const localized = resolveContentForLanguage(contents, recipient.language);
      await firebaseNotification(
        localized.title,
        localized.description,
        created,
        String(recipient._id),
        undefined,
        undefined
      );
      await emitNotificationToUser({
        userId: String(recipient._id),
        type: "new",
        payload,
      });
    }
  }

  return { sentCount: recipients.length, notificationId: created._id };
}

async function createSendNotification(req: Request, res: Response) {
  try {
    const {
      contents,
      targetType,
      targetOwner = false,
      roleIds = [],
      siteIds = [],
      guardIds = [],
    } = req.body as {
      contents: ContentsMap;
      targetType: SendTargetType;
      targetOwner?: boolean;
      roleIds?: string[];
      siteIds?: string[];
      guardIds?: string[];
    };

    const result = await dispatchSendNotification(req, {
      contents,
      targetType,
      targetOwner,
      roleIds,
      siteIds,
      guardIds,
    });

    return await prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "send_notification.Notification_sent",
      result
    );
  } catch (error: any) {
    return await prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
}

async function resendSendNotification(req: Request, res: Response) {
  try {
    const sender = req.user as UserPayload;
    const notificationId = String(req.body?.notificationId || "").trim();

    if (!notificationId || !mongoose.Types.ObjectId.isValid(notificationId)) {
      return throwError("send_notification.Notification_not_found", StatusCodes.NOT_FOUND);
    }

    const existing = await Notification.findOne({
      _id: new mongoose.Types.ObjectId(notificationId),
      senderId: new mongoose.Types.ObjectId(String(sender._id)),
      notificationType: NotificationType.SEND_NOTIFICATION,
    }).lean();

    if (!existing) {
      return throwError("send_notification.Notification_not_found", StatusCodes.NOT_FOUND);
    }

    const contents = normalizeContentsMap(existing.contents);
    const targetType = normalizeSendTargetType(existing.targetType as string | undefined);
    const selectedTargets = Array.isArray(existing.selectedTargets)
      ? existing.selectedTargets.map((item: any) => ({
          id: String(item?.id ?? "").trim(),
          name: String(item?.name ?? "").trim(),
        }))
      : [];
    const targetOwner =
      Boolean((existing as any).targetOwner) ||
      selectedTargets.some((item) => item.id === COMPANY_OWNER_TARGET_ID);

    if (!targetType) {
      return throwError("send_notification.Cannot_resend", StatusCodes.BAD_REQUEST);
    }

    const targetIds = selectedTargets
      .map((item) => item.id)
      .filter(
        (id) =>
          id &&
          id !== COMPANY_OWNER_TARGET_ID &&
          id !== GUARD_ALL_TARGET_ID &&
          id !== SITE_ALL_TARGET_ID
      );

    if (isSiteTargetType(targetType)) {
      const result = await dispatchSendNotification(req, {
        contents,
        targetType,
        siteIds: targetIds,
      });
      return await prepareSuccessResponse(
        StatusCodes.OK,
        req,
        res,
        "send_notification.Notification_resent",
        result
      );
    }

    if (targetType === "guard") {
      const result = await dispatchSendNotification(req, {
        contents,
        targetType: "guard",
        guardIds: targetIds,
      });
      return await prepareSuccessResponse(
        StatusCodes.OK,
        req,
        res,
        "send_notification.Notification_resent",
        result
      );
    }

    if (!targetOwner && !targetIds.length) {
      return throwError("send_notification.Cannot_resend", StatusCodes.BAD_REQUEST);
    }

    const result = await dispatchSendNotification(req, {
      contents,
      targetType: "company",
      targetOwner,
      roleIds: targetIds,
      siteIds: [],
      guardIds: [],
    });

    return await prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "send_notification.Notification_resent",
      result
    );
  } catch (error: any) {
    return await prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
}

async function listSentNotifications(req: Request, res: Response) {
  try {
    const sender = req.user as UserPayload;
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 10;
    const skip = (page - 1) * limit;
    const search = (req.query.search as string)?.trim();
    const targetType = String(req.query.targetType || req.query.visibleTo || "")
      .trim()
      .toLowerCase();
    const fromDate = String(req.query.fromDate || "").trim();
    const toDate = String(req.query.toDate || "").trim();

    const matchStage: Record<string, unknown> = {
      senderId: new mongoose.Types.ObjectId(String(sender._id)),
      notificationType: NotificationType.SEND_NOTIFICATION,
      contents: { $exists: true, $ne: null },
    };

    if (targetType && ["company", "site_management", "site_supervisor", "guard"].includes(targetType)) {
      // Include legacy "site" rows when filtering Site Supervisor.
      matchStage.targetType =
        targetType === "site_supervisor" ? { $in: ["site_supervisor", "site"] } : targetType;
    }

    if (fromDate || toDate) {
      const createdAtFilter: Record<string, Date> = {};
      if (/^\d{4}-\d{2}-\d{2}$/.test(fromDate)) {
        createdAtFilter.$gte = moment.utc(fromDate, "YYYY-MM-DD").startOf("day").toDate();
      }
      if (/^\d{4}-\d{2}-\d{2}$/.test(toDate)) {
        createdAtFilter.$lte = moment.utc(toDate, "YYYY-MM-DD").endOf("day").toDate();
      }
      if (Object.keys(createdAtFilter).length) {
        matchStage.createdAt = createdAtFilter;
      }
    }

    const pipeline: any[] = [
      { $match: matchStage },
      {
        $lookup: {
          from: "users",
          localField: "recipientIds",
          foreignField: "_id",
          pipeline: [{ $project: { _id: 1, name: 1, email: 1, userType: 1, language: 1 } }],
          as: "recipients",
        },
      },
      {
        $addFields: {
          recipientCount: { $size: { $ifNull: ["$recipientIds", []] } },
        },
      },
    ];

    if (search) {
      const searchRegex = { $regex: search, $options: "i" };
      pipeline.push({
        $match: {
          $or: [
            { message: searchRegex },
            { "contents.en.title": searchRegex },
            { "contents.en.description": searchRegex },
            { "recipients.name": searchRegex },
            { "recipients.email": searchRegex },
          ],
        },
      });
    }

    pipeline.push({
      $facet: {
        data: [
          { $sort: { createdAt: -1 } },
          { $skip: skip },
          { $limit: limit },
          {
            $addFields: {
              title: {
                $ifNull: [
                  "$contents.en.title",
                  {
                    $let: {
                      vars: {
                        firstLang: {
                          $arrayElemAt: [{ $objectToArray: { $ifNull: ["$contents", {}] } }, 0],
                        },
                      },
                      in: "$$firstLang.v.title",
                    },
                  },
                ],
              },
              description: {
                $ifNull: [
                  "$contents.en.description",
                  { $ifNull: ["$message", ""] },
                ],
              },
            },
          },
          {
            $project: {
              _id: 1,
              contents: 1,
              title: 1,
              description: 1,
              message: 1,
              createdAt: 1,
              recipientCount: 1,
              recipients: 1,
              targetType: 1,
              targetOwner: 1,
              selectedTargets: 1,
            },
          },
        ],
        total: [{ $count: "count" }],
      },
    });

    const result = await Notification.aggregate(pipeline);
    const data = result[0]?.data || [];
    const total = result[0]?.total[0]?.count || 0;

    return await preparePaginationResponse(StatusCodes.OK, req, res, data, {
      total,
      page,
      limit,
    });
  } catch (error: any) {
    return await prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
}

async function listSendNotificationRoles(req: Request, res: Response) {
  try {
    const roles = DEFAULT_ROLE_TEMPLATES.filter((t) => t.status === 1).map((t) => ({
      _id: t.roleCode,
      roleName: t.defaultName,
      roleCode: t.roleCode,
    }));

    return await prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "send_notification.Roles_fetched",
      roles
    );
  } catch (error: any) {
    return await prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
}

export default {
  createSendNotification,
  resendSendNotification,
  listSentNotifications,
  listSendNotificationRoles,
};
