import { Request } from "express";
import { z } from "zod";
import { Types } from "mongoose";
import { DeliveryType } from "../../../models/deliveryTypeModel";
import { getCompanyId } from "../../helper/userHelper";

const titleLangSchema = (req: Request, langKey: "en" | "hi" | "ar" | "ur") =>
    z
        .string({
            required_error: req.t(`validation.title_${langKey}_required`),
            invalid_type_error: req.t(`validation.title_${langKey}_required`),
        })
        .trim()
        .min(2, req.t("delivery.type_title_min"))
        .max(50, req.t("delivery.type_title_max"))
        .regex(/^(?=.*\p{L})[\p{L}\p{N}][\p{L}\p{N} ._-]*$/u, req.t("delivery.type_title_format"));

const multiLangTitleSchema = (req: Request) =>
    z.object({
        en: titleLangSchema(req, "en"),
        hi: titleLangSchema(req, "hi"),
        ar: titleLangSchema(req, "ar"),
        ur: titleLangSchema(req, "ur"),
    });

const titleExists = async (titleEn: string, companyId: any, excludeId?: string) => {
    const query: any = {
        companyId,
        isDeleted: 0,
        "title.en": {
            $regex: `^${titleEn.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`,
            $options: "i",
        },
    };
    if (excludeId && Types.ObjectId.isValid(excludeId)) query._id = { $ne: excludeId };
    return DeliveryType.exists(query);
};

export const createDeliveryTypeValidator = (req: Request) =>
    z.object({
        title: multiLangTitleSchema(req).superRefine(async (title, ctx) => {
            const companyId = await getCompanyId(req);
            if (await titleExists(title.en, companyId)) {
                ctx.addIssue({
                    path: ["en"],
                    code: z.ZodIssueCode.custom,
                    message: req.t("delivery.type_already_exists"),
                });
            }
        }),
    });

export const updateDeliveryTypeValidator = (req: Request) =>
    z
        .object({
            _id: z
                .string({
                    required_error: req.t("delivery.type_id_required"),
                    invalid_type_error: req.t("delivery.type_id_required"),
                })
                .refine((value) => Types.ObjectId.isValid(value), {
                    message: req.t("delivery.type_id_invalid"),
                }),
            title: multiLangTitleSchema(req),
        })
        .superRefine(async (data, ctx) => {
            const companyId = await getCompanyId(req);
            if (await titleExists(data.title.en, companyId, data._id)) {
                ctx.addIssue({
                    path: ["title", "en"],
                    code: z.ZodIssueCode.custom,
                    message: req.t("delivery.type_already_exists"),
                });
            }
        });

export const toggleDeliveryTypeStatusValidator = (req: Request) => {
    const queryTypeId = req.query?.typeId;
    const current = req.body?.typeId;
    if ((current == null || current === "") && queryTypeId != null && queryTypeId !== "") {
        req.body = { ...(req.body || {}), typeId: String(queryTypeId) };
    }
    return z.object({
        typeId: z
            .string({
                required_error: req.t("delivery.type_id_required"),
                invalid_type_error: req.t("delivery.type_id_invalid"),
            })
            .trim()
            .refine((value) => Types.ObjectId.isValid(value), {
                message: req.t("delivery.type_id_invalid"),
            }),
    });
};

export default {
    createDeliveryTypeValidator,
    updateDeliveryTypeValidator,
    toggleDeliveryTypeStatusValidator,
};
