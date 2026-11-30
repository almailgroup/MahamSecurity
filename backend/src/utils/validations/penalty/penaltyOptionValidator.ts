import { Request } from "express";
import { z } from "zod";
import { Types } from "mongoose";
import { PenaltyOption } from "../../../models/penaltyOptionModel";
import { PENALTY_AMOUNT_MAX } from "../../constants/penaltyAmountConstants";
import { normalizeMultiLangTitle } from "../../helper/multiLangTitleHelper";

const titleLangSchema = (req: Request, langKey: "en" | "hi" | "ar" | "ur") =>
  z
    .string({
      required_error: req.t(`validation.title_${langKey}_required`),
      invalid_type_error: req.t(`validation.title_${langKey}_required`),
    })
    .trim()
    .min(2, req.t("penalty_option.title_min"))
    .max(150, req.t("penalty_option.title_max"))
    .regex(new RegExp("^[\\p{L}\\p{N} .'’,\\-_]+$", "u"), req.t("penalty_option.title_format"));

const multiLangTitleSchema = (req: Request) =>
  z.object({
    en: titleLangSchema(req, "en"),
    hi: titleLangSchema(req, "hi"),
    ar: titleLangSchema(req, "ar"),
    ur: titleLangSchema(req, "ur"),
  });

const amountSchema = (req: Request) =>
  z.preprocess(
    (val) => {
      if (val === "" || val === null || val === undefined) return null;
      return val;
    },
    z
      .union([
        z.null(),
        z.coerce
          .number({
            invalid_type_error: req.t("penalty_option.amount_invalid"),
          })
          .positive({ message: req.t("penalty_option.amount_positive") })
          .max(PENALTY_AMOUNT_MAX, { message: req.t("penalty_option.amount_max") }),
      ])
      .optional()
  );

const optionTitleExists = async (titleEn: string, excludeId?: string) => {
  const query: any = {
    "title.en": { $regex: `^${titleEn.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, $options: "i" },
  };
  if (excludeId && Types.ObjectId.isValid(excludeId)) {
    query._id = { $ne: excludeId };
  }
  return PenaltyOption.exists(query);
};

export const createPenaltyOptionValidator = (req: Request) =>
  z.object({
    title: multiLangTitleSchema(req).superRefine(async (title, ctx) => {
      if (await optionTitleExists(title.en)) {
        ctx.addIssue({
          path: ["en"],
          code: z.ZodIssueCode.custom,
          message: req.t("penalty_option.already_exists"),
        });
      }
    }),
    amount: amountSchema(req),
  });

export const updatePenaltyOptionValidator = (req: Request) =>
  z
    .object({
      _id: z
        .string({
          required_error: req.t("penalty_option.id_required"),
          invalid_type_error: req.t("penalty_option.id_required"),
        })
        .refine((value) => Types.ObjectId.isValid(value), {
          message: req.t("penalty_option.id_invalid"),
        }),
      title: multiLangTitleSchema(req),
      amount: amountSchema(req),
    })
    .superRefine(async (data, ctx) => {
      const title = normalizeMultiLangTitle(data.title);
      if (await optionTitleExists(title.en, data._id)) {
        ctx.addIssue({
          path: ["title", "en"],
          code: z.ZodIssueCode.custom,
          message: req.t("penalty_option.already_exists"),
        });
      }
    });

export default {
  createPenaltyOptionValidator,
  updatePenaltyOptionValidator,
};
