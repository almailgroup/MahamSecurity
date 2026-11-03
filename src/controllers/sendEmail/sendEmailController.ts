import path from "path";
import fs from "fs";
import { Request, Response } from "express";
import mongoose from "mongoose";
import moment from "moment-timezone";
import { StatusCodes } from "http-status-codes";
import { GetObjectCommand } from "@aws-sdk/client-s3";
import { UserType } from "../../utils/enum";
import { UserPayload } from "../../utils/interface/user";
import {
  prepareErrorResponse,
  preparePaginationResponse,
  prepareSuccessResponse,
} from "../../utils/handler/responseHandler";
import { throwError } from "../../utils/handler/errorHandler";
import { getCompanyId } from "../../utils/helper/userHelper";
import { DEFAULT_ROLE_TEMPLATES } from "../../utils/helper/roleHelper";
import {
  getS3Client,
  isS3StorageEnabled,
  resolveS3Location,
} from "../../utils/helper/s3StorageHelper";
import { languages } from "../../i18n/i18n";
import { ENV } from "../../utils/config/envConfig";
import { sendCustomEmail } from "../../email";
import { SendCustomEmailAttachment } from "../../email/mailController";
import { User } from "../../models/userModel";
import { Role } from "../../models/roleModel";
import {
  SendEmail,
  SendEmailAttachment,
  SendEmailLocalizedContent,
} from "../../models/sendEmailModel";

const FALLBACK_LANG = "en";
const COMPANY_OWNER_TARGET_ID = "__company_owner__";
const GUARD_ALL_TARGET_ID = "__all_guards__";
const SITE_ALL_TARGET_ID = "__all_sites__";
const TEMPLATE_ROLE_CODES: string[] = DEFAULT_ROLE_TEMPLATES.map((t) => t.roleCode);

type ContentsMap = Record<string, SendEmailLocalizedContent>;
type SendTargetType = "company" | "site_management" | "site_supervisor" | "guard";

const SITE_TARGET_TYPES: SendTargetType[] = ["site_management", "site_supervisor"];

function isSiteTargetType(targetType: string): targetType is SendTargetType {
  return (SITE_TARGET_TYPES as readonly string[]).includes(targetType);
}

function resolveSiteUserType(targetType: SendTargetType): number {
  if (targetType === "site_management") return UserType.SITE_MANAGEMENT;
  return UserType.SITE_SUPERVISOR;
}

type RecipientUser = {
  _id: mongoose.Types.ObjectId;
  language?: string;
  email?: string;
  name?: string;
};

const isCompanyActor = (userType: number) =>
  userType === UserType.COMPANY || userType === UserType.COMPANY_ROLE;

const isAdminActor = (userType: number) =>
  userType === UserType.ADMIN || userType === UserType.SUB_ADMIN;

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
): { lang: string; subject: string; description: string } {
  const preferred = normalizeUserLanguage(language);
  const pick =
    contents[preferred] ||
    contents[FALLBACK_LANG] ||
    Object.values(contents).find((c) => c?.subject && c?.description);

  if (!pick?.subject || !pick?.description) {
    throwError("send_email.No_content", StatusCodes.BAD_REQUEST);
  }

  const usedLang = contents[preferred]
    ? preferred
    : contents[FALLBACK_LANG]
      ? FALLBACK_LANG
      : Object.keys(contents).find(
          (k) => contents[k]?.subject && contents[k]?.description
        ) || FALLBACK_LANG;

  return {
    lang: usedLang,
    subject: String(pick?.subject || "").trim(),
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

  return (await User.find(userQuery).select("_id language email name").lean()) as RecipientUser[];
}

async function resolveSiteRecipients(
  req: Request,
  siteIds: string[] = [],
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

  return (await User.find(query).select("_id language email name").lean()) as RecipientUser[];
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

  return (await User.find(query).select("_id language email name").lean()) as RecipientUser[];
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

  return (await User.find(query).select("_id language email name").lean()) as RecipientUser[];
}

async function resolveMailAttachments(
  attachments: SendEmailAttachment[] = []
): Promise<SendCustomEmailAttachment[]> {
  const resolved: SendCustomEmailAttachment[] = [];

  for (const att of attachments) {
    if (!att?.path || !att?.fileName) continue;

    const localCandidates = [
      att.path,
      path.isAbsolute(att.path) ? att.path : path.join(process.cwd(), att.path),
      path.join(process.cwd(), "uploads", att.path),
    ];

    const localPath = localCandidates.find((p) => {
      try {
        return fs.existsSync(p) && fs.statSync(p).isFile();
      } catch {
        return false;
      }
    });

    if (localPath) {
      resolved.push({
        filename: att.fileName,
        path: localPath,
        contentType: att.mimeType,
      });
      continue;
    }

    if (isS3StorageEnabled()) {
      try {
        const { bucket, key } = resolveS3Location(att.path, "send_email.Invalid_attachment");
        const obj = await getS3Client().send(
          new GetObjectCommand({ Bucket: bucket, Key: key })
        );
        const bytes = await obj.Body?.transformToByteArray();
        if (bytes?.length) {
          resolved.push({
            filename: att.fileName,
            content: Buffer.from(bytes),
            contentType: att.mimeType || obj.ContentType || "application/octet-stream",
          });
          continue;
        }
      } catch (err) {
        console.error(`Failed to download attachment ${att.fileName}:`, err);
      }
    }

    if (ENV.AWS_BASE_URL) {
      const href = `${ENV.AWS_BASE_URL.replace(/\/$/, "")}/${String(att.path).replace(/^\//, "")}`;
      resolved.push({
        filename: att.fileName,
        path: href,
        contentType: att.mimeType,
      });
    }
  }

  return resolved;
}

async function createSendEmail(req: Request, res: Response) {
  try {
    const sender = req.user as UserPayload;
    const {
      contents,
      targetType,
      targetOwner: targetOwnerRaw = false,
      roleIds = [],
      siteIds = [],
      guardIds = [],
      attachments = [],
    } = req.body as {
      contents: ContentsMap;
      targetType: SendTargetType;
      targetOwner?: boolean;
      roleIds?: string[];
      siteIds?: string[];
      guardIds?: string[];
      attachments?: SendEmailAttachment[];
    };

    const companyScoped = isCompanyActor(sender.userType);
    const targetOwner =
      isAdminActor(sender.userType) && targetType === "company"
        ? Boolean(targetOwnerRaw)
        : false;

    let recipients: RecipientUser[] = [];
    if (targetType === "company") {
      const roleRecipients = roleIds.length ? await resolveRoleRecipients(req, roleIds) : [];
      const ownerRecipients = targetOwner ? await resolveOwnerRecipients(req) : [];
      recipients = uniqueRecipients([...roleRecipients, ...ownerRecipients]);
    } else if (isSiteTargetType(targetType)) {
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
      return throwError("send_email.No_recipients", StatusCodes.BAD_REQUEST);
    }

    // Ensure EN (fallback) content exists before fan-out
    resolveContentForLanguage(contents, FALLBACK_LANG);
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

    let fromEmail = ENV.SMTP_FROM_EMAIL;
    let fromName = ENV.WEB_NAME || "Security SaaS";
    if (isCompanyActor(sender.userType)) {
      const companyId = await getCompanyId(req);
      const company = await User.findById(companyId).select("name email").lean();
      if (company?.email) fromEmail = String(company.email);
      if (company?.name) fromName = String(company.name);
    }

    const mailAttachments = await resolveMailAttachments(attachments);

    let sentCount = 0;
    let skippedCount = 0;
    let failedCount = 0;

    for (const recipient of recipients) {
      const email = String(recipient.email || "").trim();
      if (!email) {
        skippedCount += 1;
        continue;
      }

      try {
        const localized = resolveContentForLanguage(contents, recipient.language);
        await sendCustomEmail({
          to: email,
          from: `"${fromName}" <${fromEmail}>`,
          fromName,
          name: String(recipient.name || "").trim() || undefined,
          subject: localized.subject,
          description: localized.description,
          attachments: mailAttachments,
        });
        sentCount += 1;
      } catch {
        failedCount += 1;
      }
    }

    const normalizedAttachments = Array.isArray(attachments)
      ? attachments
          .filter((att: any) => att?.path)
          .map((att: any) => ({
            path: String(att.path),
            fileName: String(att.fileName || att.name || "file"),
            mimeType: att.mimeType ? String(att.mimeType) : undefined,
            size: att.size != null ? Number(att.size) : undefined,
            thumbnail: att.thumbnail ? String(att.thumbnail) : null,
          }))
      : [];

    const created = await SendEmail.create({
      senderId: sender._id,
      senderType: sender.userType,
      contents,
      attachments: normalizedAttachments,
      recipientIds,
      targetType,
      targetOwner,
      selectedTargets,
      sentCount,
      skippedCount,
      failedCount,
    });

    return await prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "send_email.Email_sent",
      {
        sentCount,
        skippedCount,
        failedCount,
        sendEmailId: created._id,
      }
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

async function listSentEmails(req: Request, res: Response) {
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
            { "contents.en.subject": searchRegex },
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
              subject: {
                $ifNull: [
                  "$contents.en.subject",
                  {
                    $let: {
                      vars: {
                        firstLang: {
                          $arrayElemAt: [
                            { $objectToArray: { $ifNull: ["$contents", {}] } },
                            0,
                          ],
                        },
                      },
                      in: "$$firstLang.v.subject",
                    },
                  },
                ],
              },
              description: {
                $ifNull: ["$contents.en.description", ""],
              },
            },
          },
          {
            $project: {
              _id: 1,
              contents: 1,
              subject: 1,
              description: 1,
              attachments: 1,
              createdAt: 1,
              recipientCount: 1,
              recipients: 1,
              targetType: 1,
              targetOwner: 1,
              selectedTargets: 1,
              sentCount: 1,
              skippedCount: 1,
              failedCount: 1,
            },
          },
        ],
        total: [{ $count: "count" }],
      },
    });

    const result = await SendEmail.aggregate(pipeline);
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


export default {
  createSendEmail,
  listSentEmails,
};
