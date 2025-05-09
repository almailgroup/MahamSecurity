import { Request } from "express";
import { z } from "zod";

// Validator for creating or updating GuardType
export const guardTypeValidator = (req: Request) =>
  z.object({
    title: z
      .string({
        required_error: req.t("validation.title_required"),
        invalid_type_error: req.t("validation.title_string"),
      })
      .min(2, req.t("validation.title_min"))
      .max(100, req.t("validation.title_max")),
  });

export const updateGuardTypeValidator = (req: Request) =>
  z.object({
    guardTypeId: z
      .string({
        required_error: req.t("validation.guardTypeId_required"),
        invalid_type_error: req.t("validation.guardTypeId_string"),
      })
      .min(24, req.t("validation.invalid_guardTypeId")),

    title: z
      .string({
        required_error: req.t("validation.title_required"),
        invalid_type_error: req.t("validation.title_string"),
      })
      .min(2, req.t("validation.title_min"))
      .max(100, req.t("validation.title_max")),
  });




// Validator for creating or updating Guard
export const guardValidator = (req: Request) =>
  z.object({
    user: z
      .string({
        required_error: req.t("validation.user_id_required"),
        invalid_type_error: req.t("validation.user_id_string"),
      })
      .min(24, req.t("validation.user_id_invalid")),
    name: z.string({
      required_error: req.t("validation.name_required"),
      invalid_type_error: req.t("validation.name_string"),
    }).min(2, req.t("validation.name_min")).max(100, req.t("validation.name_max")),

    email: z.string({
      required_error: req.t("validation.email_required"),
      invalid_type_error: req.t("validation.email_string"),
    }).min(5, req.t("validation.email_min")).max(100, req.t("validation.email_max")),

    mobile: z.string({
      required_error: req.t("validation.phone_required"),
      invalid_type_error: req.t("validation.phone_string"),
    }).min(5, req.t("validation.phone_min")).max(20, req.t("validation.phone_max")),

    gender: z.enum(["male", "female", "other"], {
      required_error: req.t("validation.gender_required"),
      invalid_type_error: req.t("validation.gender_enum"),
    }),

    dateOfBirth: z
      .string({
        required_error: req.t("validation.dateOfBirth_required"),
        invalid_type_error: req.t("validation.dateOfBirth_invalid_type"),
      })
      .min(1, req.t("validation.dateOfBirth_required")) // handles empty strings
      .refine((val) => !isNaN(Date.parse(val)), {
        message: req.t("validation.dateOfBirth_invalid"),
      })
      .transform((val) => new Date(val)),


    height: z.string().optional(),
    weight: z.string().optional(),

    language: z.string({
      required_error: req.t("validation.language_required"),
      invalid_type_error: req.t("validation.language_string"),
    }).min(2, req.t("validation.language_min")).max(100, req.t("validation.language_max")),

    guardType: z.string({
      required_error: req.t("validation.guard_type_required"),
      invalid_type_error: req.t("validation.guard_type_string"),
    }).min(24, req.t("validation.guard_type_id_invalid")).max(24, req.t("validation.guard_type_id_invalid")),

    joinDate: z.string({
      required_error: req.t("validation.join_date_required"),
    }).refine((val) => !isNaN(Date.parse(val)), {
      message: req.t("validation.join_date_invalid"),
    }).transform((val) => new Date(val)),

    address: z.string({
      required_error: req.t("validation.address_required"),
      invalid_type_error: req.t("validation.address_string"),
    }).min(2, req.t("validation.address_min")).max(100, req.t("validation.address_max")),

    city: z.string({
      required_error: req.t("validation.city_required"),
      invalid_type_error: req.t("validation.city_string"),
    }).min(2, req.t("validation.city_min")).max(100, req.t("validation.city_max")),

    state: z.string({
      required_error: req.t("validation.state_required"),
      invalid_type_error: req.t("validation.state_string"),
    }).min(2, req.t("validation.state_min")).max(100, req.t("validation.state_max")),

    country: z.string({
      required_error: req.t("validation.country_required"),
      invalid_type_error: req.t("validation.country_string"),
    }).min(2, req.t("validation.country_min")).max(100, req.t("validation.country_max")),

    zipcode: z.string({
      required_error: req.t("validation.zipcode_required"),
      invalid_type_error: req.t("validation.zipcode_string"),
    }).min(2, req.t("validation.zipcode_min")).max(100, req.t("validation.zipcode_max")),

    notes: z.string({
      required_error: req.t("validation.notes_required"),
      invalid_type_error: req.t("validation.notes_string"),
    }).min(2, req.t("validation.notes_min")).max(100, req.t("validation.notes_max")),
  });

export const guardupdateValidator = (req: Request) =>
  z.object({
    guardId: z
      .string({
        required_error: req.t("validation.guardId_required"),
        invalid_type_error: req.t("validation.guardId_invalid_type"),
      })
      .min(24, req.t("validation.guard_id_invalid"))
      .max(24, req.t("validation.guard_id_invalid")),

    user: z
      .string({
        required_error: req.t("validation.userId_required"),
        invalid_type_error: req.t("validation.userId_invalid_type"),
      })
      .min(24, req.t("validation.user_id_invalid"))
      .max(24, req.t("validation.user_id_invalid")),

    guardType: z
      .string({
        required_error: req.t("validation.guardType_required"),
        invalid_type_error: req.t("validation.guardType_invalid_type"),
      })
      .min(24, req.t("validation.guard_type_id_invalid"))
      .max(24, req.t("validation.guard_type_id_invalid")),
  });


export default {
  guardTypeValidator,
  updateGuardTypeValidator,
  guardValidator,
  guardupdateValidator,
};