import { z } from "zod";
import { Request } from "express";

export const instructionValidator = (req: Request) =>
  z.object({
    title: z.preprocess(
      val => val === "" ? undefined : val,
      z.string({
        required_error: req.t("validation.title_required"),
      })
      .min(1, req.t("validation.title_required"))
      .max(100, req.t("validation.title_max_length"))
    ),
    description: z.preprocess(
      val => val === "" ? undefined : val,
      z.string({
        required_error: req.t("validation.description_required"),
      })
      .min(1, req.t("validation.description_required"))
      .max(500, req.t("validation.description_max_length"))
    )
  });

export default {
  instructionValidator,
};
