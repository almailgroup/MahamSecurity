import { Request, Response } from "express";
import mongoose from "mongoose";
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
  firebaseNotification,
  getNotification,
} from "../../utils/helper/notificationHelper";
import { emitNotificationToUser } from "../../utils/helper/socketHelper";
import { User } from "../../models/userModel";
import { Role } from "../../models/roleModel";
import { Notification } from "../../models/notificationModel";

const FALLBACK_LANG = "en";

const isCompanyActor = (userType: number) =>
  userType === UserType.COMPANY || userType === UserType.SUPERVISOR;

const TEMPLATE_ROLE_CODES: string[] = DEFAULT_ROLE_TEMPLATES.map((t) => t.roleCode);

type LocalizedContent = { title: string; description: string };
type ContentsMap = Record<string, LocalizedContent>;

type RecipientUser = {
  _id: mongoose.Types.ObjectId;
  language?: string;
};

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

async function resolveSiteRecipients(req: Request, siteIds: string[]): Promise<RecipientUser[]> {
  const sender = req.user as UserPayload;
  const objectSiteIds = siteIds.map((id) => new mongoose.Types.ObjectId(id));
  const query: Record<string, unknown> = {
    _id: { $in: objectSiteIds },
    userType: UserType.SITES,
    isDeleted: 0,
  };

  if (isCompanyActor(sender.userType)) {
    query.companyId = await getCompanyId(req);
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
    targetType: "company" | "site";
    roleIds?: string[];
    siteIds?: string[];
  }
) {
  const sender = req.user as UserPayload;
  const { contents, targetType, roleIds = [], siteIds = [] } = params;

  const recipients =
    targetType === "company"
      ? await resolveRoleRecipients(req, roleIds)
      : await resolveSiteRecipients(req, siteIds);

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
  } else {
    const sites = await User.find({
      _id: { $in: siteIds.map((id) => new mongoose.Types.ObjectId(id)) },
    })
      .select("_id name")
      .lean();
    selectedTargets = sites.map((s: any) => ({
      id: String(s._id),
      name: String(s.name || ""),
    }));
  }

  const created = await Notification.create({
    senderId: sender._id,
    senderType: sender.userType,
    recipientIds,
    targetType,
    selectedTargets,
    contents,
    message: fallback.description,
    notificationType: NotificationType.SEND_NOTIFICATION,
    readBy: [],
    deletedBy: [],
    isRead: false,
  });

  const payload = await getNotification(created._id);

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

  return { sentCount: recipients.length, notificationId: created._id };
}

async function createSendNotification(req: Request, res: Response) {
  try {
    const { contents, targetType, roleIds = [], siteIds = [] } = req.body as {
      contents: ContentsMap;
      targetType: "company" | "site";
      roleIds?: string[];
      siteIds?: string[];
    };

    const result = await dispatchSendNotification(req, {
      contents,
      targetType,
      roleIds,
      siteIds,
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
    const targetType = existing.targetType as "company" | "site" | undefined;
    const selectedTargets = Array.isArray(existing.selectedTargets)
      ? existing.selectedTargets.map((item: any) => ({
          id: String(item?.id ?? "").trim(),
          name: String(item?.name ?? "").trim(),
        }))
      : [];

    if (!targetType || !["company", "site"].includes(targetType) || !selectedTargets.length) {
      return throwError("send_notification.Cannot_resend", StatusCodes.BAD_REQUEST);
    }

    const targetIds = selectedTargets.map((item) => item.id).filter(Boolean);

    if (!targetIds.length) {
      return throwError("send_notification.Cannot_resend", StatusCodes.BAD_REQUEST);
    }

    if (targetType === "site") {
      const invalidSiteId = targetIds.find((id) => !mongoose.Types.ObjectId.isValid(id));
      if (invalidSiteId) {
        return throwError("send_notification.Cannot_resend", StatusCodes.BAD_REQUEST);
      }
    }

    const result = await dispatchSendNotification(req, {
      contents,
      targetType,
      roleIds: targetType === "company" ? targetIds : [],
      siteIds: targetType === "site" ? targetIds : [],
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

    const matchStage: Record<string, unknown> = {
      senderId: new mongoose.Types.ObjectId(String(sender._id)),
      notificationType: NotificationType.SEND_NOTIFICATION,
      contents: { $exists: true, $ne: null },
    };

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

async function listSendNotificationSites(req: Request, res: Response) {
  try {
    const sender = req.user as UserPayload;

    const query: Record<string, unknown> = {
      userType: UserType.SITES,
      isDeleted: 0,
      isActive: 1,
    };

    if (isCompanyActor(sender.userType)) {
      query.companyId = await getCompanyId(req);
    }

    const sites = await User.find(query)
      .select("_id name email companyId userType isActive language")
      .sort({ name: 1 })
      .lean();

    return await prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "send_notification.Sites_fetched",
      sites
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
  listSendNotificationSites,
};
