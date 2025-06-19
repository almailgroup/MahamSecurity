import { z } from "zod";
import { Request } from "express";

const complainValidator = (req: Request) =>
  z.object({
    subject: z
      .string({
        required_error: req.t("complain.subject_name_required"),
        invalid_type_error: req.t("complain.subject_name_string"),
      })
      .trim()
      .min(2, req.t("complain.subject_name_min"))
      .max(50, req.t("complain.subject_name_max"))
      .regex(/^[A-Za-z0-9\s]+$/, req.t("complain.subject_no_special_characters")),
    description: z
      .string({
        required_error: req.t("complain.description_required"),
        invalid_type_error: req.t("complain.description_string"),
      })
      .trim()
      .min(5, req.t("complain.description_min"))
      .max(255, req.t("complain.description_max")),
  });

const updateComplainValidator = (req: Request) =>
  z.object({
    complainId: z
      .string({
        required_error: req.t("complain.complaint_id_required"),
        invalid_type_error: req.t("complain.complaint_id_string"),
      })
      .min(1, req.t("complain.complaint_id_required")),
    subject: z
      .string({
        invalid_type_error: req.t("complain.subject_name_string"),
      })
      .trim()
      .min(2, req.t("complain.subject_name_min"))
      .max(50, req.t("complain.subject_name_max"))
      .regex(/^[A-Za-z0-9\s]+$/, req.t("complain.subject_no_special_characters"))
      .optional(),
    description: z
      .string({
        invalid_type_error: req.t("complain.description_string"),
      })
      .trim()
      .min(5, req.t("complain.description_min"))
      .max(255, req.t("complain.description_max"))
      .optional(),
  });

const statusUpdateComplainValidator = (req: Request) =>
  z.object({
    complainId: z
      .string({
        required_error: req.t("complain.complaint_id_required"),
        invalid_type_error: req.t("complain.complaint_id_string"),
      })
      .min(1, req.t("complain.complaint_id_required")),
    status: z.preprocess(
      (val) => val === "" ? undefined : Number(val),
      z.number({
        required_error: req.t("complain.status_required"),
        invalid_type_error: req.t("complain.status_number"),
      })
        .int(req.t("complain.status_invalid"))
        .refine(
          (val) => [1, 2, 3, 4].includes(val),
          { message: req.t("complain.status_invalid") }
        )
    ),
    reply: z
      .string({
        invalid_type_error: req.t("complain.reply_string"),
      })
      .transform((val) => val.trim() === "" ? undefined : val.trim())
      .optional()
      .refine(
        (val) => val === undefined || val.length >= 2,
        { message: req.t("complain.reply_min") }
      )
      .refine(
        (val) => val === undefined || val.length <= 255,
        { message: req.t("complain.reply_max") }
      )
  });

export default {
  complainValidator,
  updateComplainValidator,
  statusUpdateComplainValidator
};
