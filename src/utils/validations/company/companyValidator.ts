import { z } from "zod";
import { Request } from "express";

export const companyValidator = (req: Request) =>
  z.object({
    userName: z.string({
      required_error: req.t("validation.name_required"),
    }).min(1, req.t("validation.name_required")),
    email: z.string({
      required_error: req.t("validation.email_required"),
    }).email(req.t("validation.email_required")),
    password: z.string({
      required_error: req.t("validation.password_required"),
    }).min(6, req.t("validation.password_required")),
    mobile: z.string({
      required_error: req.t("validation.phone_required"),
    }).min(10, req.t("validation.phone_required")),
  });

export const generalSettingsValidator = (req: Request) =>
  z.object({
    appName: z.string({
      required_error: req.t("validation.appName_required"),
    }).min(1, req.t("validation.appName_required")),
  });

export const companySettingsValidator = (req: Request) =>
  z.object({
    companyName: z.string({
      required_error: req.t("validation.companyName_required"),
    }).min(1, req.t("validation.companyName_required")),
    address: z.string({
      required_error: req.t("validation.address_required"),
    }).min(1, req.t("validation.address_required")),
    clientNumberPrefix: z.string({
      required_error: req.t("validation.clientPrefix_required"),
    }).min(1, req.t("validation.clientPrefix_required")),
  });

export default {
    companyValidator,
  generalSettingsValidator,
  companySettingsValidator,
};