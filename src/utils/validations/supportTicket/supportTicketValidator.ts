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
        .min(5, { message: req.t("validation.subject_min_length") })
        .refine((val) => /[a-zA-Z]/.test(val), {
          message: req.t("validation.subject_must_contain_letters"),
        }),
      message: z
        .string({ required_error: req.t("validation.message_required") })
        .min(5, { message: req.t("validation.message_min") })
        .max(500, { message: req.t("validation.message_max") })
        .refine(
          (val) => val === undefined || val === "" || val.trim().length > 0,
          {
            message: req.t("validation.message_only_spaces"),
          }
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
      message: z.string().optional(),
      mediaMessage: z.array(z.string()).optional(),
    })
    .refine(
      (data) =>
        data.message || (data.mediaMessage && data.mediaMessage.length > 0),
      {
        message: req.t("validation.message_required"),
        path: ["message"],
      }
    );

const approveTicketValidator = (req: Request) =>
  z.object({
    ticketId: z.string({
      required_error: req.t("validation.ticketId_required"),
    }),
    assignType: z
      .union([
        z.literal(SupportTicketAssignType.ROLE),
        z.literal(SupportTicketAssignType.SITE),
      ])
      .optional(),
    assignToRoleId: z.string().optional(),
    assignToSiteId: z.string().optional(),
    assignmentNotes: z.string().max(500).optional(),
  });

const rejectTicketValidator = (req: Request) =>
  z.object({
    ticketId: z.string({
      required_error: req.t("validation.ticketId_required"),
    }),
    assignmentNotes: z.string().max(500).optional(),
  });

const assignTicketValidator = (req: Request) =>
  z.object({
    ticketId: z.string({
      required_error: req.t("validation.ticketId_required"),
    }),
    assignType: z.union([
      z.literal(SupportTicketAssignType.ROLE),
      z.literal(SupportTicketAssignType.SITE),
    ], {
      required_error: req.t("validation.assignType_required"),
    }),
    assignToRoleId: z.string().optional(),
    assignToSiteId: z.string().optional(),
    assignmentNotes: z.string().max(500).optional(),
  });

const resolveTicketValidator = (req: Request) =>
  z.object({
    ticketId: z.string({
      required_error: req.t("validation.ticketId_required"),
    }),
    assignmentNotes: z.string().max(500).optional(),
  });

export default {
  createTicketValidator,
  sendMessageValidator,
  approveTicketValidator,
  rejectTicketValidator,
  assignTicketValidator,
  resolveTicketValidator,
};
