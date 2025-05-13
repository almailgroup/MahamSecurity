import { z } from "zod";
import { Request } from "express";

export const companyValidator = (req: Request) =>
  z.object({
    name: z.preprocess(
      (val) => val === "" ? undefined : val,
      z.string({
        required_error: req.t("validation.name_required"),
      })
        .min(2, req.t("validation.name_min"))
        .max(50, req.t("validation.name_max"))
    ),

    email: z.preprocess(
      (val) => val === "" ? undefined : val,
      z.string({
        required_error: req.t("validation.email_required"),
      })
        .email(req.t("validation.email_invalid"))
    ),

    password: z.preprocess(
      (val) => val === "" ? undefined : val,
      z.string({
        required_error: req.t("validation.password_required"),
      })
        .min(8, req.t("validation.password_min"))
        .max(128, req.t("validation.password_max"))
    ),

    mobile: z.preprocess(
      (value) => {
        if (typeof value === "string") {
          const cleaned = value.replace(/[\s+]/g, "");
          return cleaned === "" ? undefined : cleaned;
        }
        return value;
      },
      z
        .string({ required_error: req.t("validation.mobile_required") })
        .min(8, req.t("validation.mobile_min"))
        .max(14, req.t("validation.mobile_max"))
    ),
  });


export const generalSettingValidator = (req: Request) =>
  z.object({
    appName: z.preprocess(
      (val) => val === "" ? undefined : val,
      z.string({
        required_error: req.t("validation.name_required"),
      })
        .min(2, req.t("validation.name_min"))
        .max(100, req.t("validation.name_max"))
    ),
  });

export const updatedcompanyValidator = (req: Request) =>
  z.object({
    userId: z.string({
      required_error: req.t("validation.userId_required"),
    }),
    name: z.preprocess(
      (val) => val === "" ? undefined : val,
      z.string({
        required_error: req.t("validation.name_required"),
      })
        .min(2, req.t("validation.name_min"))
        .max(50, req.t("validation.name_max"))
    ),
    email: z.preprocess(
      (val) => val === "" ? undefined : val,
      z.string({
        required_error: req.t("validation.email_required"),
      })
        .email(req.t("validation.email_invalid"))
    ),
    mobile: z.preprocess(
      (value) => {
        if (typeof value === "string") {
          const cleaned = value.replace(/[\s+]/g, "");
          return cleaned === "" ? undefined : cleaned;
        }
        return value;
      },
      z
        .string({ required_error: req.t("validation.mobile_required") })
        .min(8, req.t("validation.mobile_min"))
        .max(14, req.t("validation.mobile_max"))
    ),
  });

export const companySettingsValidator = (req: Request) =>
  z.object({
    companyName: z.preprocess(
      (val) => val === "" ? undefined : val,
      z.string({
        required_error: req.t("validation.companyName_required"),
      })
        .min(2, req.t("validation.companyName_min_length")) // assume 2 is your intended min
        .max(100, req.t("validation.companyName_max_length"))
    ),
    address: z.preprocess(
      (val) => val === "" ? undefined : val,
      z.string({
        required_error: req.t("validation.address_required"),
      })
        .min(2, req.t("validation.address_min"))
        .max(255, req.t("validation.address_max"))
    ),
  });
export default {
  companyValidator,
  companySettingsValidator,
  updatedcompanyValidator,
  generalSettingValidator
};