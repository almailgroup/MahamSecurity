import { Request } from "express";
import { z } from "zod";
import { Types } from "mongoose";
import { IncidentType } from "../../../models/incidentTypeModel";

const titleSchema = (req: Request) =>
  z
    .string({
      required_error: req.t("incident_type.title_required"),
      invalid_type_error: req.t("incident_type.title_required"),
    })
    .trim()
    .min(2, req.t("incident_type.title_min"))
    .max(50, req.t("incident_type.title_max"))
    .regex(new RegExp("^[\\p{L}\\p{N} .\\-_]+$", "u"), req.t("incident_type.title_format"));

const typeTitleExists = async (title: string, excludeId?: string) => {
  const query: any = {
    title: { $regex: `^${title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, $options: "i" },
  };
  if (excludeId && Types.ObjectId.isValid(excludeId)) {
    query._id = { $ne: excludeId };
  }
  return IncidentType.exists(query);
};

export const createIncidentTypeValidator = (req: Request) =>
  z.object({
    title: titleSchema(req).superRefine(async (title, ctx) => {
      if (await typeTitleExists(title)) {
        ctx.addIssue({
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
      title: titleSchema(req),
    })
    .superRefine(async (data, ctx) => {
      if (await typeTitleExists(data.title, data._id)) {
        ctx.addIssue({
          path: ["title"],
          code: z.ZodIssueCode.custom,
          message: req.t("incident_type.already_exists"),
        });
      }
    });

export default {
  createIncidentTypeValidator,
  updateIncidentTypeValidator,
};
