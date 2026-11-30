import { z } from "zod";
import { Request } from "express";
import { Types } from "mongoose";

const optionalText = (val: unknown) => {
  if (val === null || val === undefined) return undefined;
  return val;
};

const objectIdString = (req: Request, requiredKey: string, invalidKey: string) =>
  z
    .string({
      required_error: req.t(requiredKey),
      invalid_type_error: req.t(invalidKey),
    })
    .trim()
    .min(1, req.t(requiredKey))
    .refine((value) => Types.ObjectId.isValid(value), {
      message: req.t(invalidKey),
    });

export const createGuardGroupValidator = (req: Request) =>
  z.object({
    name: z
      .string({
        required_error: req.t("guard_group.name_required"),
        invalid_type_error: req.t("guard_group.name_required"),
      })
      .trim()
      .min(1, req.t("guard_group.name_empty"))
      .max(100, req.t("guard_group.name_max")),
    description: z.preprocess(
      optionalText,
      z
        .string({ invalid_type_error: req.t("guard_group.description_max") })
        .trim()
        .max(500, req.t("guard_group.description_max"))
        .optional()
    ),
  });

export const updateGuardGroupValidator = (req: Request) =>
  z.object({
    name: z
      .string({ invalid_type_error: req.t("guard_group.name_required") })
      .trim()
      .min(1, req.t("guard_group.name_empty"))
      .max(100, req.t("guard_group.name_max"))
      .optional(),
    description: z.preprocess(
      optionalText,
      z
        .string({ invalid_type_error: req.t("guard_group.description_max") })
        .trim()
        .max(500, req.t("guard_group.description_max"))
        .optional()
    ),
  });

export const updateGuardGroupMembersValidator = (req: Request) =>
  z.object({
    guardIds: z
      .array(
        objectIdString(
          req,
          "guard_group.guard_id_required",
          "guard_group.invalid_guard_id"
        )
      )
      .optional()
      .default([]),
  });

export const addGuardGroupMemberValidator = (req: Request) =>
  z.object({
    guardId: objectIdString(
      req,
      "guard_group.guard_id_required",
      "guard_group.invalid_guard_id"
    ),
  });

export default {
  createGuardGroupValidator,
  updateGuardGroupValidator,
  updateGuardGroupMembersValidator,
  addGuardGroupMemberValidator,
};
