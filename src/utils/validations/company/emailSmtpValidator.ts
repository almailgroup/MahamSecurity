import { z } from "zod";
import { Request } from "express";

export const emailSmtpValidator = (req: Request) =>
  z.object({
    senderName: z.string({
      required_error: req.t("validation.senderName_required"),
    }).min(1, req.t("validation.senderName_required")),

    senderEmail: z.string({
      required_error: req.t("validation.senderEmail_required"),
    }).email(req.t("validation.senderEmail_invalid")),

    smtpDriver: z.string({
      required_error: req.t("validation.smtpDriver_required"),
    }),

    smtpHost: z.string({
      required_error: req.t("validation.smtpHost_required"),
    }),

    smtpUsername: z.string({
      required_error: req.t("validation.smtpUsername_required"),
    }),

    smtpPassword: z.string({
      required_error: req.t("validation.smtpPassword_required"),
    }),

    smtpEncryption: z.string({
      required_error: req.t("validation.smtpEncryption_required"),
    }),

    smptPort: z.number({
      required_error: req.t("validation.smtpPort_required"),
      invalid_type_error: req.t("validation.smtpPort_must_be_number"),
    }).int(req.t("validation.smtpPort_integer")),
  });

export default {
    emailSmtpValidator,
}