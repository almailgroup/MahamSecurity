import { z } from "zod";
import { Request } from "express";

export const emailSmtpValidator = (req: Request) =>
  z.object({
    senderName: z.preprocess(
      val => val === "" ? undefined : val,
      z.string({
        required_error: req.t("validation.senderName_required"),
      })
      .min(1, req.t("validation.senderName_required"))
      .max(100, req.t("validation.senderName_max_length"))
    ),

    senderEmail: z.preprocess(
      val => typeof val === "string" ? val.trim() : (val === "" ? undefined : val),
      z.string({
        required_error: req.t("validation.senderEmail_required"),
      })
      .email(req.t("validation.senderEmail_invalid"))
      .max(255, req.t("validation.senderEmail_max_length"))
    ),

    smtpDriver: z.preprocess(
      val => val === "" ? undefined : val,
      z.string({
        required_error: req.t("validation.smtpDriver_required"),
      })
      .min(1, req.t("validation.smtpDriver_required"))
      .max(20, req.t("validation.smtpDriver_max_length"))
    ),

    smtpHost: z.preprocess(
      val => val === "" ? undefined : val,
      z.string({
        required_error: req.t("validation.smtpHost_required"),
      })
      .min(1, req.t("validation.smtpHost_required"))
      .max(255, req.t("validation.smtpHost_max_length"))
      .refine(value => {
        const hostRegex = /^(([a-zA-Z0-9]|[a-zA-Z0-9][a-zA-Z0-9\-]*[a-zA-Z0-9])\.)*([A-Za-z0-9]|[A-Za-z0-9][A-Za-z0-9\-]*[A-Za-z0-9])$/;
        return hostRegex.test(value);
      }, req.t("validation.smtpHost_invalid"))
    ),

    smtpUsername: z.preprocess(
      val => val === "" ? undefined : val,
      z.string({
        required_error: req.t("validation.smtpUsername_required"),
      })
      .min(1, req.t("validation.smtpUsername_required"))
      .max(255, req.t("validation.smtpUsername_max_length"))
    ),

    smtpPassword: z.preprocess(
      val => val === "" ? undefined : val,
      z.string({
        required_error: req.t("validation.smtpPassword_required"),
      })
      .min(2, req.t("validation.smtpPassword_min_length"))
      .max(128, req.t("validation.smtpPassword_max_length"))
    ),

    smtpEncryption: z.preprocess(
      val => val === "" ? undefined : val,
      z.string({
        required_error: req.t("validation.smtpEncryption_required"),
      })
      .refine(value => ['tls', 'ssl', 'none'].includes(value.toLowerCase()),
        req.t("validation.smtpEncryption_invalid"))
    ),

    smtpPort: z.preprocess(
      val => val === "" ? undefined : Number(val),
      z.number({
        required_error: req.t("validation.smtpPort_required"),
        invalid_type_error: req.t("validation.smtpPort_must_be_number"),
      })
      .int(req.t("validation.smtpPort_integer"))
      .min(1, req.t("validation.smtpPort_min_value"))
      .max(65535, req.t("validation.smtpPort_max_value"))
      .refine(port => [25, 465, 587, 2525].includes(port),
        req.t("validation.smtpPort_common_ports"))
    ),
  });

export default {
  emailSmtpValidator,
};
