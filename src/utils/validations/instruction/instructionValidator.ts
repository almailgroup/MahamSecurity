import { z } from "zod";
import { Request } from "express";
import { Instruction } from "../../../models/instructionModel";

export const instructionValidator = (req: Request) =>
  z.object({
    site: z
        .string({
          required_error: req.t("validation.site_required"),
        })
        .min(2, req.t("validation.site_required")),
    title: z.preprocess(
      val => val === "" ? undefined : val,
      z.string({
        required_error: req.t("validation.title_required"),
      })
        .min(2, req.t("validation.title_min"))
        .max(255, req.t("validation.title_max"))
    )
      
      .superRefine(async (title, ctx: any) => {
        title = title.trim();
        const existingTitle = await Instruction.findOne({
          title: { $regex: `^${title}$`, $options: "i" },
          isDeleted: 0
        });
      }),
    
    description: z.preprocess(
      val => val === "" ? undefined : val,
      z.string({
        required_error: req.t("validation.description_required"),
      })
        .min(2, req.t("validation.description_min_length"))
    )
  });

export const updateInstructionValidator = (req: Request) =>
  z
    .object({
      instructionId: z
        .string({
          required_error: req.t("validation.id_required"),
        })
        .min(2, req.t("validation.id_required")),
      site: z
        .string({
          required_error: req.t("validation.site_required"),
        })
        .min(2, req.t("validation.site_required")),
      title: z.preprocess(
        val => (val === "" ? undefined : val),
        z
          .string({
            required_error: req.t("validation.title_required"),
          })
          .min(2, req.t("validation.title_min"))
          .max(255, req.t("validation.title_max"))
      ),
      description: z.preprocess(
        val => (val === "" ? undefined : val),
        z
          .string({
            required_error: req.t("validation.description_required"),
          })
          .min(2, req.t("validation.description_min_length"))
      ),
    })
    .superRefine(async (data, ctx: any) => {
      if (data.title && data.instructionId && data.site) {
        const title = data.title.trim();

        const existingTitle = await Instruction.findOne({
          _id: { $ne: data.instructionId },
          title: { $regex: `^${title}$`, $options: "i" },
          company: req.user._id,
          site: data.site,
          isDeleted: 0,
        });

        if (existingTitle) {
          ctx.addIssue({
            path: ["title"],
            message: req.t("instruction.Instruction_already_exists"),
          });
        }
      }
    });

export default {
  instructionValidator,
  updateInstructionValidator
};
