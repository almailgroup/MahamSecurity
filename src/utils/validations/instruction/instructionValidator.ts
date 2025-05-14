import { z } from "zod";
import { Request } from "express";

export const instructionValidator = (req: Request) =>
  z.object({
    title: z.preprocess(
      val => val === "" ? undefined : val,
      z.string({
        required_error: req.t("validation.title_required"),
      })
        .min(2, req.t("validation.title_min"))
        .max(255, req.t("validation.title_max"))
    ),
    description: z.preprocess(
      val => val === "" ? undefined : val,
      z.string({
        required_error: req.t("validation.description_required"),
      })
        .min(2, req.t("validation.description_min_length"))
    )
  });

export const updateInstructionValidator = (req: Request) =>
  z.object({
    instructionId: z
      .string({
        required_error: req.t("validation.id_required"),
      })
      .min(2, req.t("validation.id_required")),
    title: z.preprocess(
      val => val === "" ? undefined : val,
      z.string({
        required_error: req.t("validation.title_required"),
      })
        .min(2, req.t("validation.title_min"))
        .max(255, req.t("validation.title_max"))
    ),
    description: z.preprocess(
      val => val === "" ? undefined : val,
      z.string({
        required_error: req.t("validation.description_required"),
      })
        .min(2, req.t("validation.description_min_length"))
    )
  });


export default {
  instructionValidator,
  updateInstructionValidator
};
