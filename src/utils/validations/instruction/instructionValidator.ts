import { z } from "zod";
import { Request } from "express";
import { Instruction } from "../../../models/instructionModel";
import { validateUniqueTitle } from "../../helper/userHelper";


// Validator for creating instruction
export const instructionValidator = (req: Request) =>
  z
    .object({
      site: z
        .string({ required_error: req.t("validation.site_required") })
        .min(2, req.t("validation.site_required")),
      title: z.preprocess(
        val => (val === "" ? undefined : val),
        z
          .string({ required_error: req.t("validation.title_required") })
          .min(2, req.t("validation.title_min"))
          .max(255, req.t("validation.title_max"))
      ),
      description: z.preprocess(
        val => (val === "" ? undefined : val),
        z
          .string({ required_error: req.t("validation.description_required") })
          .min(2, req.t("validation.description_min_length"))
      ),
    })
    .superRefine(async (data, ctx) => {
      if (data.title && data.site) {
        const existingTitle = await validateUniqueTitle({
          title: data.title,
          site: data.site,
          userId: req.user._id.toString(),
        });

        if (existingTitle) {
          ctx.addIssue({
            path: ["title"],
            code: z.ZodIssueCode.custom,
            message: req.t("validation.title_already_exists"),
          });
        }
      }
    });

// Validator for updating instruction
export const updateInstructionValidator = (req: Request) =>
  z
    .object({
      instructionId: z
        .string({ required_error: req.t("validation.id_required") })
        .min(2, req.t("validation.id_required")),
      site: z
        .string({ required_error: req.t("validation.site_required") })
        .min(2, req.t("validation.site_required")),
      title: z.preprocess(
        val => (val === "" ? undefined : val),
        z
          .string({ required_error: req.t("validation.title_required") })
          .min(2, req.t("validation.title_min"))
          .max(255, req.t("validation.title_max"))
      ),
      description: z.preprocess(
        val => (val === "" ? undefined : val),
        z
          .string({ required_error: req.t("validation.description_required") })
          .min(2, req.t("validation.description_min_length"))
      ),
    })
    .superRefine(async (data, ctx) => {
      if (data.title && data.instructionId && data.site) {
        const existingTitle = await validateUniqueTitle({
          title: data.title,
          instructionId: data.instructionId,
          site: data.site,
          userId: req.user._id.toString(),
        });

        if (existingTitle) {
          ctx.addIssue({
            path: ["title"],
            code: z.ZodIssueCode.custom,
            message: req.t("validation.title_already_exists"),
          });
        }
      }
    });

export default {
  instructionValidator,
  updateInstructionValidator,
};
