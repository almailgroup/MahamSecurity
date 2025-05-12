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

export const companyUpdateValidator = (req: Request) =>
  z.object({
    companyId: z.string({
      required_error: req.t("validation.companyId_required"),
    }).min(24, req.t("validation.invalid_companyId")),
  });

export const companyDeleteValidator = (req: Request) =>
  z.object({
    companyId: z.string({
      required_error: req.t("validation.companyId_required"),
    }).min(24, req.t("validation.invalid_companyId")),
  });

export const generalSettingsValidator = (req: Request) =>
  z.object({
    appName: z.string({
      required_error: req.t("validation.appName_required"),
    }).min(1, req.t("validation.appName_required")),
    companyId: z.string({
      required_error: req.t("validation.companyId_required"),
    }).min(24, req.t("validation.invalid_companyId")),
  });

export const updateGeneralSettingsValidator = (req: Request) =>
  z.object({
    companyId: z.string({
      required_error: req.t("validation.companyId_required"),
    }).min(24, req.t("validation.invalid_companyId")),
  });

export const companySettingsValidator = (req: Request) =>
  z.object({
    companyId: z.string({
      required_error: req.t("validation.companyId_required"),
    }).min(24, req.t("validation.invalid_companyId")),
    companyName: z.string({
      required_error: req.t("validation.companyName_required"),
    }).min(1, req.t("validation.companyName_required")),
    companyEmail: z.string({
      required_error: req.t("validation.companyEmail_required"),
    }).email(req.t("validation.invalid_email")),
    mobile: z.string({
      required_error: req.t("validation.mobile_required"),
    }).min(10, req.t("validation.mobile_required")),
    address: z.string({
      required_error: req.t("validation.address_required"),
    }).min(1, req.t("validation.address_required")),
    currencyIcon: z.string({
      required_error: req.t("validation.currencyIcon_required"),
    }).min(1, req.t("validation.currencyIcon_required")),
    guardNumberPrefix: z.string({
      required_error: req.t("validation.guardPrefix_required"),
    }).min(1, req.t("validation.guardPrefix_required")),
    clientNumberPrefix: z.string({
      required_error: req.t("validation.clientPrefix_required"),
    }).min(1, req.t("validation.clientPrefix_required")),
    // timezone: z.string({
    //   required_error: req.t("validation.timeZone_required"),
    // }).min(1, req.t("validation.timeZone_required")),
    // systemDateFormat: z.string({
    //   required_error: req.t("validation.dateFormat_required"),
    // }).min(1, req.t("validation.dateFormat_required")),
    // systemTimeFormat: z.string({
    //   required_error: req.t("validation.timeFormat_required"),
    // }).min(1, req.t("validation.timeFormat_required")),
  });

export const getCompanySettingsValidator = (req: Request) =>
  z.object({
    companyId: z.string({
      required_error: req.t("validation.companyId_required"),
    }).min(24, req.t("validation.invalid_companyId")),
  });

export const updateCompanySettingsValidator = (req: Request) =>
  z.object({
    companyId: z.string({
      required_error: req.t("validation.companyId_required"),
    }).min(24, req.t("validation.invalid_companyId")),
  });


export default {
    companyValidator,
  companyUpdateValidator,
  companyDeleteValidator,
  generalSettingsValidator,
  updateGeneralSettingsValidator,
  companySettingsValidator,
  getCompanySettingsValidator,
    updateCompanySettingsValidator
};