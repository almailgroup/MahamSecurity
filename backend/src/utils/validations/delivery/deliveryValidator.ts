import { z } from "zod";
import { Request } from "express";
import moment from "moment-timezone";
import { Types } from "mongoose";
import { UserType } from "../../enum";
import { getCompanyAttendanceTimezone, getCompanyId } from "../../helper/userHelper";

const MAX_FILE_BYTES = 25 * 1024 * 1024;
const ALLOWED_FILE = /\.(png|jpe?g|webp|pdf|doc|docx)$/i;

const optionalText = (max: number) =>
    z.preprocess(
        (value) => (value == null ? "" : String(value)),
        z.string().trim().max(max)
    );

const objectIdSchema = (message: string) =>
    z
        .string()
        .trim()
        .refine((value) => Types.ObjectId.isValid(value), { message });

const documentSchema = z.object({
    name: optionalText(200).optional(),
    description: optionalText(500).optional(),
    type: optionalText(120).optional(),
    fileUrl: z.preprocess(
        (value) => (value == null ? "" : String(value)),
        z.string().trim().min(1)
    ),
    url: z.any().optional(),
    path: z.any().optional(),
    size: z.union([z.string(), z.number()]).optional().nullable(),
    thumbnail: z.string().nullable().optional(),
});

const declaredBytes = (size: unknown) => {
    if (size == null || size === "") return null;
    const bytes = Number(size);
    return Number.isFinite(bytes) ? bytes : null;
};

/** Accepts signed-upload keys: document/{file} or document/{companyId}/{file}. */
const companyFilePattern = (companyId: string) => {
    const company = String(companyId).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(
        `^(?:uploads/)?document/(?:${company}/)?[^/]+\\.(png|jpe?g|webp|pdf|doc|docx)$`,
        "i"
    );
};

const documentsSchema = (req: Request, min?: number) => {
    let schema = z.array(documentSchema).max(5, req.t("delivery.too_many_files"));
    if (min) schema = schema.min(min, { message: req.t("delivery.attachment_required") });
    return schema.superRefine(async (documents, ctx) => {
        if (!documents.length) return;
        const companyId = await getCompanyId(req);
        const pattern = companyFilePattern(String(companyId));

        for (let index = 0; index < documents.length; index += 1) {
            const document = documents[index];
            const fileUrl = String(document.fileUrl || "").trim().replace(/\\/g, "/").replace(/^\/+/, "");

            const external =
                !fileUrl ||
                fileUrl.includes("..") ||
                fileUrl.includes("://") ||
                /^(https?:|data:|blob:|s3:)/i.test(fileUrl);
            if (external || !ALLOWED_FILE.test(fileUrl) || !pattern.test(fileUrl)) {
                ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    path: [index, "fileUrl"],
                    message: req.t("delivery.file_not_allowed"),
                });
                continue;
            }

            const bytes = declaredBytes(document.size);
            if (bytes == null || bytes <= 0) {
                ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    path: [index, "size"],
                    message: req.t("delivery.file_size_required"),
                });
                continue;
            }
            if (bytes > MAX_FILE_BYTES) {
                ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    path: [index, "size"],
                    message: req.t("delivery.file_too_large"),
                });
            }
        }
    });
};

const kindSchema = (req: Request, required = false) => {
    const schema = z
        .string({
            required_error: req.t("delivery.type_invalid"),
            invalid_type_error: req.t("delivery.type_invalid"),
        })
        .refine((value) => Types.ObjectId.isValid(value), {
            message: req.t("delivery.type_invalid"),
        });
    return z.preprocess(
        (value) => (value == null || value === "" ? undefined : String(value)),
        required ? schema : schema.optional()
    );
};

const expectedAtSchema = (req: Request) =>
    z.preprocess((value) => {
        if (value == null || value === "") return null;
        const date = new Date(String(value));
        return Number.isNaN(date.getTime()) ? value : date.toISOString();
    }, z.string().datetime({ message: req.t("delivery.expected_required") }).nullable().optional());

const assertExpectedAt = async (
    req: Request,
    expectedAt: string | null | undefined,
    required: boolean,
    ctx: z.RefinementCtx
) => {
    if (!expectedAt) {
        if (required) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                path: ["expectedAt"],
                message: req.t("delivery.expected_required"),
            });
        }
        return;
    }
    const companyId = await getCompanyId(req);
    const timezone = (await getCompanyAttendanceTimezone(companyId)) || "UTC";
    if (moment(expectedAt).isBefore(moment.tz(timezone))) {
        ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["expectedAt"],
            message: req.t("delivery.expected_past"),
        });
    }
};

const createDeliveryValidator = (req: Request) =>
    z
        .object({
            deliveryType: kindSchema(req, true),
            comment: optionalText(2000).optional(),
            expectedAt: expectedAtSchema(req),
            documents: documentsSchema(req).optional().nullable(),
        })
        .superRefine(async (value, ctx) => {
            if (Number(req.user?.userType) !== UserType.SITE_MANAGEMENT) return;
            await assertExpectedAt(req, value.expectedAt, true, ctx);
        });

const deliveryIdValidator = (req: Request) =>
    z.object({
        deliveryId: objectIdSchema(req.t("delivery.invalid_id")),
    });

const acceptDeliveryValidator = (req: Request) =>
    deliveryIdValidator(req).and(
        z.object({
            comment: optionalText(2000).optional(),
        })
    );

const receivedDeliveryValidator = (req: Request) =>
    deliveryIdValidator(req).and(
        z.object({
            comment: optionalText(2000).refine((value) => value.length > 0, {
                message: req.t("delivery.comment_required"),
            }),
            documents: documentsSchema(req, 1),
        })
    );

const reviewDeliveryValidator = (req: Request) =>
    deliveryIdValidator(req).and(
        z.object({
            action: z.literal("approve"),
            comment: optionalText(2000).refine((value) => value.length > 0, {
                message: req.t("delivery.handling_comment_required"),
            }),
        })
    );

const closeDeliveryValidator = (req: Request) =>
    deliveryIdValidator(req).and(
        z.object({
            comment: optionalText(2000).optional(),
        })
    );

const assignDeliveryValidator = (req: Request) =>
    deliveryIdValidator(req).and(
        z.object({
            toGuardId: objectIdSchema(req.t("delivery.guard_invalid")),
            comment: optionalText(2000).optional(),
        })
    );

export default {
    createDeliveryValidator,
    acceptDeliveryValidator,
    receivedDeliveryValidator,
    reviewDeliveryValidator,
    closeDeliveryValidator,
    assignDeliveryValidator,
};
