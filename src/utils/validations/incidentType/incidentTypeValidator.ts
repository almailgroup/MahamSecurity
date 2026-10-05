import { Request } from "express";
import { z } from "zod";
import { Types } from "mongoose";
import { IncidentType } from "../../../models/incidentTypeModel";
import { normalizeMultiLangTitle } from "../../helper/multiLangTitleHelper";

const titleLangSchema = (req: Request, langKey: "en" | "hi" | "ar" | "ur") =>
  z
    .string({
      required_error: req.t(`validation.title_${langKey}_required`),
      invalid_type_error: req.t(`validation.title_${langKey}_required`),
    })
    .trim()
    .min(2, req.t("incident_type.title_min"))
    .max(50, req.t("incident_type.title_max"))
    .regex(new RegExp("^[\\p{L}\\p{N} .\\-_]+$", "u"), req.t("incident_type.title_format"));

const multiLangTitleSchema = (req: Request) =>
  z.object({
    en: titleLangSchema(req, "en"),
    hi: titleLangSchema(req, "hi"),
    ar: titleLangSchema(req, "ar"),
    ur: titleLangSchema(req, "ur"),
  });

const typeTitleExists = async (titleEn: string, excludeId?: string) => {
  const query: any = {
    "title.en": { $regex: `^${titleEn.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, $options: "i" },
  };
  if (excludeId && Types.ObjectId.isValid(excludeId)) {
    query._id = { $ne: excludeId };
  }
  return IncidentType.exists(query);
};

export const createIncidentTypeValidator = (req: Request) =>
  z.object({
    title: multiLangTitleSchema(req).superRefine(async (title, ctx) => {
      if (await typeTitleExists(title.en)) {
        ctx.addIssue({
          path: ["en"],
          code: z.ZodIssueCode.custom,
          message: req.t("incident_type.already_exists"),
        });
      }
    }),
  });

export const updateIncidentTypeValidator = (req: Request) =>
  z
    .object({
      _id: z
        .string({
          required_error: req.t("incident_type.id_required"),
          invalid_type_error: req.t("incident_type.id_required"),
        })
        .refine((value) => Types.ObjectId.isValid(value), {
          message: req.t("incident_type.id_invalid"),
        }),
      title: multiLangTitleSchema(req),
    })
    .superRefine(async (data, ctx) => {
      const title = normalizeMultiLangTitle(data.title);
      if (await typeTitleExists(title.en, data._id)) {
        ctx.addIssue({
          path: ["title", "en"],
          code: z.ZodIssueCode.custom,
          message: req.t("incident_type.already_exists"),
        });
      }
    });

export default {
  createIncidentTypeValidator,
  updateIncidentTypeValidator,
};
