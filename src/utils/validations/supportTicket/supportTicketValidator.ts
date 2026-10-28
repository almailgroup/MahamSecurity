import { z } from "zod";
import { Request } from "express";
import { SupportTicketAssignType } from "../../enum";

const createTicketValidator = (req: Request) =>
  z
    .object({
      msgType: z
        .number({ required_error: req.t("validation.msgType_required") })
        .int(),
      subject: z
        .string({
          required_error: req.t("validation.subject_required"),
        })
        .transform((val) => val.trim())
        .pipe(
          z
            .string()
            .min(5, { message: req.t("validation.subject_min_length") })
            .refine((val) => /[a-zA-Z]/.test(val), {
              message: req.t("validation.subject_must_contain_letters"),
            })
        ),
      message: z
        .string({ required_error: req.t("validation.message_required") })
        .transform((val) => val.trim())
        .pipe(
          z
            .string()
            .min(5, { message: req.t("validation.message_min") })
            .max(500, { message: req.t("validation.message_max") })
        ),
      mediaMessage: z.array(z.string()).optional(),
      assignToRoleId: z.string().optional(),
    })
    .refine(
      (data) =>
        data.message !== undefined ||
        (data.mediaMessage && data.mediaMessage.length > 0),
      {
        message: req.t("validation.message_required"),
        path: ["message"],
      }
    );

const sendMessageValidator = (req: Request) =>
  z
    .object({
      ticketId: z.string({
        required_error: req.t("validation.ticketId_required"),
      }),
      msgType: z
        .number({ required_error: req.t("validation.msgType_required") })
        .int(),
      // Empty string must become undefined — otherwise .min(1) rejects image-only sends
      message: z.preprocess(
        (val) => {
          if (val == null) return undefined;
          const trimmed = String(val).trim();
          return trimmed.length ? trimmed : undefined;
        },
        z.string().min(1).optional()
      ),
      mediaMessage: z.array(z.string()).optional(),
    })
    .refine(
      (data) =>
        Boolean(data.message) ||
        (Array.isArray(data.mediaMessage) && data.mediaMessage.length > 0),
      {
        message: req.t("validation.message_required"),
        path: ["message"],
      }
    );

const supportTicketAssignTypeSchema = z.preprocess(
  (val) => (val === "" || val == null ? undefined : Number(val)),
  z
    .union([
      z.literal(SupportTicketAssignType.ROLE),
      z.literal(SupportTicketAssignType.SITE),
      z.literal(SupportTicketAssignType.SITE_MANAGER),
      z.literal(SupportTicketAssignType.SUB_ADMIN),
    ])
    .optional()
);

const approveTicketValidator = (req: Request) =>
  z.object({
    ticketId: z.string({
      required_error: req.t("validation.ticketId_required"),
    }),
    assignType: supportTicketAssignTypeSchema,
    assignTo: z.string().optional(),
    assignToUserIds: z.array(z.string()).optional(),
    assignmentNotes: z.string().max(500).optional(),
  });

const assignTicketValidator = (req: Request) =>
  z.object({
    ticketId: z.string({
      required_error: req.t("validation.ticketId_required"),
    }),
    assignType: z.preprocess(
      (val) => Number(val),
      z.union([
        z.literal(SupportTicketAssignType.ROLE),
        z.literal(SupportTicketAssignType.SITE),
        z.literal(SupportTicketAssignType.SITE_MANAGER),
        z.literal(SupportTicketAssignType.SUB_ADMIN),
      ], {
        required_error: req.t("validation.assignType_required"),
      })
    ),
    assignTo: z.string({
      required_error: req.t("validation.assignTo_required"),
    }),
    assignToUserIds: z.array(z.string()).optional(),
    assignmentNotes: z.string().max(500).optional(),
  });

export default {
  createTicketValidator,
  sendMessageValidator,
  approveTicketValidator,
  assignTicketValidator,
};
