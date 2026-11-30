import { z } from "zod";
import { Request } from "express";
import { Types } from "mongoose";
import { GraceScopeType, UserType } from "../../enum";

const toInteger = (val: unknown) => {
  if (val === "" || val === null || val === undefined) return val;
  return Number(val);
};

const emptyToUndefined = (val: unknown) => {
  if (val === "" || val === null || val === undefined) return undefined;
  return val;
};

const optionalObjectId = (req: Request) =>
  z.preprocess(
    emptyToUndefined,
    z
      .string({ invalid_type_error: req.t("setting.grace_invalid_id") })
      .refine((value) => Types.ObjectId.isValid(value), {
        message: req.t("setting.grace_invalid_id"),
      })
      .optional()
  );

const graceMinutes = (
  req: Request,
  requiredKey: string,
  integerKey: string,
  rangeKey: string
) =>
  z.preprocess(
    toInteger,
    z
      .number({
        required_error: req.t(requiredKey),
        invalid_type_error: req.t(integerKey),
      })
      .int(req.t(integerKey))
      .min(0, req.t(rangeKey))
      .max(240, req.t(rangeKey))
  );

const lateCheckInField = (req: Request) =>
  graceMinutes(
    req,
    "setting.grace_late_check_in_required",
    "setting.grace_late_check_in_integer",
    "setting.grace_late_check_in_range"
  );

const earlyCheckOutField = (req: Request) =>
  graceMinutes(
    req,
    "setting.grace_early_check_out_required",
    "setting.grace_early_check_out_integer",
    "setting.grace_early_check_out_range"
  );

export const createGraceConfigValidator = (req: Request) =>
  z
    .object({
      scopeType: z.nativeEnum(GraceScopeType, {
        errorMap: () => ({ message: req.t("setting.grace_scope_type_required") }),
      }),
      lateCheckInTime: lateCheckInField(req),
      earlyCheckOutTime: earlyCheckOutField(req),
      guardId: optionalObjectId(req),
      guardGroupId: optionalObjectId(req),
      siteManagmentId: optionalObjectId(req),
      assigneeUserType: z.preprocess(
        emptyToUndefined,
        z
          .coerce.number()
          .refine(
            (v) => v === UserType.GUARD || v === UserType.SITE_SUPERVISOR,
            { message: req.t("setting.grace_invalid_assignee_user_type") }
          )
          .optional()
      ),
    })
    .superRefine((data, ctx) => {
      if (data.scopeType === GraceScopeType.COMPANY) {
        if (data.guardId || data.guardGroupId || data.siteManagmentId) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: req.t("setting.grace_company_scope_no_targets"),
            path: ["scopeType"],
          });
        }
      } else if (data.scopeType === GraceScopeType.SITE) {
        if (!data.siteManagmentId) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: req.t("setting.grace_site_id_required"),
            path: ["siteManagmentId"],
          });
        }
        if (data.guardId || data.guardGroupId) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: req.t("setting.grace_site_scope_only_site"),
            path: ["scopeType"],
          });
        }
      } else if (data.scopeType === GraceScopeType.GROUP) {
        if (!data.guardGroupId) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: req.t("setting.grace_group_id_required"),
            path: ["guardGroupId"],
          });
        }
        if (data.guardId || data.siteManagmentId) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: req.t("setting.grace_group_scope_only_group"),
            path: ["scopeType"],
          });
        }
      } else if (data.scopeType === GraceScopeType.GUARD) {
        if (!data.guardId) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: req.t("setting.grace_guard_id_required"),
            path: ["guardId"],
          });
        }
        if (data.guardGroupId || data.siteManagmentId) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: req.t("setting.grace_guard_scope_only_guard"),
            path: ["scopeType"],
          });
        }
      }
    });

export const updateGraceConfigValidator = (req: Request) =>
  z.object({
    lateCheckInTime: lateCheckInField(req),
    earlyCheckOutTime: earlyCheckOutField(req),
  });

export default {
  createGraceConfigValidator,
  updateGraceConfigValidator,
};
