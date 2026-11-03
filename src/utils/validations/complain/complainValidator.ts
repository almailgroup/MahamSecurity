import { z } from "zod";
import { Request } from "express";
import { ComplainPriority, ComplainStatus, UserType } from "../../enum";

const prioritySchema = (req: Request) =>
  z.preprocess(
    (val) => (val === "" || val === undefined || val === null ? ComplainPriority.MEDIUM : Number(val)),
    z
      .number({
        invalid_type_error: req.t("complain.priority_invalid"),
      })
      .refine(
        (val) =>
          [
            ComplainPriority.LOW,
            ComplainPriority.MEDIUM,
            ComplainPriority.HIGH,
            ComplainPriority.URGENT,
          ].includes(val),
        { message: req.t("complain.priority_invalid") }
      )
  );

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
      .regex(/^[\p{L}\p{M}0-9\s]+$/u, req.t("complain.subject_no_special_characters")),
    description: z
      .string({
        required_error: req.t("complain.description_required"),
        invalid_type_error: req.t("complain.description_string"),
      })
      .trim()
      .min(5, req.t("complain.description_min"))
      .max(255, req.t("complain.description_max")),
    assignToRoleId: z
      .string({
        invalid_type_error: req.t("complain.assign_role_string"),
      })
      .optional()
      .or(z.literal("")),
    priority: prioritySchema(req),
  }).superRefine((data, ctx) => {
    const userType = (req.user as { userType?: number } | undefined)?.userType;
    const requiresRole =
      userType === UserType.GUARD || userType === UserType.SITE_SUPERVISOR;
    if (requiresRole && !data.assignToRoleId?.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["assignToRoleId"],
        message: req.t("complain.assign_role_required"),
      });
    }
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
      .regex(/^[\p{L}\p{M}0-9\s]+$/u, req.t("complain.subject_no_special_characters"))
      .optional(),
    description: z
      .string({
        invalid_type_error: req.t("complain.description_string"),
      })
      .trim()
      .min(5, req.t("complain.description_min"))
      .max(255, req.t("complain.description_max"))
      .optional(),
    assignToRoleId: z
      .string({
        invalid_type_error: req.t("complain.assign_role_string"),
      })
      .min(1, req.t("complain.assign_role_required"))
      .optional(),
    priority: prioritySchema(req).optional(),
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
      (val) => (val === "" ? undefined : Number(val)),
      z
        .number({
          required_error: req.t("complain.status_required"),
          invalid_type_error: req.t("complain.status_number"),
        })
        .int(req.t("complain.status_invalid"))
        .refine(
          (val) =>
            [
              ComplainStatus.IN_PROGRESS,
              ComplainStatus.RESOLVED,
            ].includes(val),
          { message: req.t("complain.status_invalid") }
        )
    ),
    reply: z
      .string({
        invalid_type_error: req.t("complain.reply_string"),
      })
      .transform((val) => (val.trim() === "" ? undefined : val.trim()))
      .optional()
      .refine((val) => val === undefined || val.length >= 2, {
        message: req.t("complain.reply_min"),
      })
      .refine((val) => val === undefined || val.length <= 255, {
        message: req.t("complain.reply_max"),
      }),
  });

const approveComplainValidator = (req: Request) =>
  z.object({
    complainId: z.string().min(1, req.t("complain.complaint_id_required")),
    assignType: z
      .preprocess((val) => (val === "" || val == null ? undefined : Number(val)), z.number().optional())
      .optional(),
    assignTo: z.string().optional(),
    assignToUserIds: z.array(z.string()).optional(),
    assignmentNotes: z.string().optional(),
  });

const reassignComplainValidator = (req: Request) =>
  z.object({
    complainId: z.string().min(1, req.t("complain.complaint_id_required")),
    assignType: z.preprocess((val) => Number(val), z.number()),
    assignTo: z.string().optional(),
    assignToUserIds: z.array(z.string()).optional(),
    assignmentNotes: z.string().optional(),
  });

export default {
  complainValidator,
  updateComplainValidator,
  statusUpdateComplainValidator,
  approveComplainValidator,
  reassignComplainValidator,
};
