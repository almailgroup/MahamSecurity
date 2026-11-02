import { Request } from "express";
import { Types } from "mongoose";
import { z } from "zod";
import moment from "moment-timezone";
import {
  objectIdValidator,
  PERSON_NAME_PATTERN,
  uploadRelativePathValidator,
} from "../common/commonValidator";
import {
  checkValidGuardType,
  emailExistsForOtherUser,
  findActiveUserByCompany,
  getCompanyId,
  getUserContactInfo,
  guardNumberExistsInCompany,
  mobileExistsForOtherUser,
  someCheckTitleExists,
} from "../../helper/userHelper";
import { checkValidPhoneNumber } from "../../helper/commonHelper";
import { UserType } from "../../enum";
import { CompanyLeavePolicy } from "../../../models/companyLeavePolicyModel";


const validateSiteManagementIdForCompany = async (
  req: Request,
  siteManagementId: string | null | undefined,
  ctx: z.RefinementCtx
) => {
  if (!siteManagementId) return;
  const companyId = await getCompanyId(req);
  const site = await findActiveUserByCompany(
    siteManagementId,
    String(companyId),
    UserType.SITE_MANAGEMENT
  );
  if (!site) {
    ctx.addIssue({
      path: ["siteManagementId"],
      code: z.ZodIssueCode.custom,
      message: req.t("guard.Default_site_not_found"),
    });
  }
};

export const validateLeavePolicyIdForCompany = async (
  req: Request,
  leavePolicyId: string | null | undefined,
  ctx: z.RefinementCtx
) => {
  const companyId = await getCompanyId(req);
  const policy = await CompanyLeavePolicy.findOne({
    _id: leavePolicyId,
    companyId: new Types.ObjectId(String(companyId)),
  }).lean();

  if (!policy) {
    ctx.addIssue({
      path: ["leavePolicyId"],
      code: z.ZodIssueCode.custom,
      message: req.t("guard.Leave_policy_not_found"),
    });
  }
};

const ymdDateRegex = /^\d{4}-\d{2}-\d{2}$/;
export const isStrictYmdDate = (value: string): boolean => {
  if (!ymdDateRegex.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
};

export const isIsoDateTime = (value: string): boolean =>
  moment(value, moment.ISO_8601, true).isValid();

const toJoinYmdInZone = (value: string, zone: string): string | null => {
  if (isStrictYmdDate(value)) return value;
  if (!isIsoDateTime(value)) return null;
  return moment.tz(moment(value).valueOf(), zone).format("YYYY-MM-DD");
};

const HEIGHT_MAX_CM = 300;
const WEIGHT_MAX_KG = 500;

export const heightStringValidator = (req: Request) =>
  z.preprocess(
    preprocessEmptyToUndefined,
    z
      .string()
      .regex(/^\d{1,3}(\.\d{1,2})?$/, req.t("validation.height_format"))
      .refine((val) => parseFloat(val) <= HEIGHT_MAX_CM, req.t("validation.height_max"))
      .optional()
  );

export const weightStringValidator = (req: Request) =>
  z.preprocess(
    preprocessEmptyToUndefined,
    z
      .string()
      .regex(/^\d{1,3}(\.\d{1,2})?$/, req.t("validation.weight_format"))
      .refine((val) => parseFloat(val) <= WEIGHT_MAX_KG, req.t("validation.weight_max"))
      .optional()
  );

const preprocessEmptyToUndefined = (val: unknown) => {
  if (val === "" || val === undefined || val === null) return undefined;
  if (typeof val === "string") {
    const trimmed = val.trim();
    return trimmed === "" ? undefined : trimmed;
  }
  return val;
};

const preprocessEmptyMobile = (val: unknown) => {
  const empty = preprocessEmptyToUndefined(val);
  if (empty === undefined) return undefined;
  if (!hasMobileSubscriberDigits(val)) return undefined;
  return typeof val === "string" ? val.trim() : val;
};

export const notesValidator = (req: Request) =>
  z.preprocess(
    preprocessEmptyToUndefined,
    z
      .string()
      .min(2, req.t("validation.notes_min"))
      .max(255, req.t("validation.notes_max"))
      .optional()
  );

export const civilIdValidator = (req: Request) =>
  z.preprocess(
    preprocessEmptyToUndefined,
    z
      .string()
      .regex(/^\d{12}$/, req.t("validation.civil_id_digits_max"))
      .optional()
  );

export const civilIdExpiryDateValidator = (req: Request) =>
  z.preprocess(
    preprocessEmptyToUndefined,
    z
      .string()
      .refine((val) => !isNaN(Date.parse(val)), {
        message: req.t("validation.civil_id_expiry_invalid"),
      })
      .transform((val) => new Date(val))
      .optional()
  );

const hasNonEmptyString = (value?: string | null): boolean =>
  Boolean(typeof value === "string" && value.trim());

export const hasMobileSubscriberDigits = (value: unknown): boolean => {
  if (value == null || String(value).trim() === "") return false;
  const subscriberDigits = String(value).trim().replace(/^\+\d+\s*/, "").replace(/\D/g, "");
  return subscriberDigits.length > 0;
};

const addEitherOrRequiredIssues = (
  ctx: z.RefinementCtx,
  paths: string[],
  message: string
) => {
  for (const path of paths) {
    ctx.addIssue({
      path: [path],
      code: z.ZodIssueCode.custom,
      message,
    });
  }
};

export const validateEmailOrMobileRequired = (
  req: Request,
  data: { email?: string; mobile?: string },
  ctx: z.RefinementCtx
) => {
  if (!hasNonEmptyString(data.email) && !hasMobileSubscriberDigits(data.mobile)) {
    addEitherOrRequiredIssues(ctx, ["email", "mobile"], req.t("validation.email_or_mobile_required"));
  }
};

export const validateCivilIdOrPassportRequired = (
  req: Request,
  data: { civilId?: string; passportNumber?: string },
  ctx: z.RefinementCtx
) => {
  if (!hasNonEmptyString(data.civilId) && !hasNonEmptyString(data.passportNumber)) {
    addEitherOrRequiredIssues(
      ctx,
      ["civilId", "passportNumber"],
      req.t("validation.civil_id_or_passport_required")
    );
  }
};

export const validateCivilIdExpiryWhenPresent = (
  req: Request,
  data: { civilId?: string; civilIdExpiryDate?: Date },
  ctx: z.RefinementCtx
) => {
  const hasCivilId = hasNonEmptyString(data.civilId);
  const hasExpiryDate =
    data.civilIdExpiryDate instanceof Date &&
    !Number.isNaN(data.civilIdExpiryDate.getTime());

  if (hasCivilId && !hasExpiryDate) {
    ctx.addIssue({
      path: ["civilIdExpiryDate"],
      code: z.ZodIssueCode.custom,
      message: req.t("validation.civil_id_expiry_required"),
    });
  }
};

export const validatePassportExpiryWhenPresent = (
  req: Request,
  data: { passportNumber?: string; passportExpiryDate?: Date },
  ctx: z.RefinementCtx
) => {
  const hasPassport = hasNonEmptyString(data.passportNumber);
  const hasExpiryDate =
    data.passportExpiryDate instanceof Date &&
    !Number.isNaN(data.passportExpiryDate.getTime());

  if (hasPassport && !hasExpiryDate) {
    ctx.addIssue({
      path: ["passportExpiryDate"],
      code: z.ZodIssueCode.custom,
      message: req.t("validation.passport_expiry_required_when_id"),
    });
  }
};

export const optionalEmailValidator = (req: Request) =>
  z.preprocess(
    preprocessEmptyToUndefined,
    z
      .string()
      .trim()
      .email(req.t("validation.email_invalid"))
      .max(100, req.t("validation.email_max"))
      .optional()
  );

export const optionalMobileValidator = (req: Request) =>
  z.preprocess(
    preprocessEmptyMobile,
    z
      .string()
      .min(8, req.t("validation.phone_min"))
      .max(20, req.t("validation.phone_max"))
      .optional()
  );

export const passportNumberValidator = (req: Request) =>
  z.preprocess(
    preprocessEmptyToUndefined,
    z
      .string()
      .min(5, req.t("validation.passport_number_min", { count: 5 }))
      .max(20, req.t("validation.passport_number_max", { count: 20 }))
      .regex(/^[A-Za-z0-9]+$/, req.t("validation.passport_number_format"))
      .optional()
  );

export const passportExpiryDateValidator = (req: Request) =>
  z.preprocess(
    preprocessEmptyToUndefined,
    z
      .string()
      .refine((val) => !isNaN(Date.parse(val)), { message: req.t("validation.passport_expiry_invalid") })
      .transform((val) => new Date(val))
      .optional()
  );

// Validator for creating or updating GuardType
const guardTypeValidator = (req: Request) =>
  z.object({
    title: z
      .string({
        required_error: req.t("validation.title_required"),
        invalid_type_error: req.t("validation.title_string"),
      })
      .trim()
      .min(5, req.t("validation.title_min"))
      .max(50, req.t("validation.title_max"))
      .regex(PERSON_NAME_PATTERN, req.t("validation.title_alpha_only"))
      .superRefine(async (title, ctx) => {
        const companyId = await getCompanyId(req);
        const exists = await someCheckTitleExists(title, companyId, undefined, true);
        if (exists) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: req.t("guardType.GuardType_already_exists"),
          });
        }
      }),
  });

const updateGuardTypeValidator = (req: Request) =>
  z.object({
    _id: z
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
      .trim()
      .min(5, req.t("validation.title_min"))
      .max(50, req.t("validation.title_max")),
  }).superRefine(async (data, ctx) => {
    const companyId = await getCompanyId(req);
    const exists = await someCheckTitleExists(data.title, companyId, data._id, false);
    if (exists) {
      ctx.addIssue({
        path: ['title'],
        code: z.ZodIssueCode.custom,
        message: req.t("guardType.GuardType_already_exists"),
      });
    }
  });

// @deprecated WeekoffPlan removed — use guard.weekOffDays instead.
/*
const yearWiseWeekoffDatesValidator = (req: Request) =>
  z.object({
    year: z
      .number({
        required_error: req.t("validation.weekoff_year_required"),
        invalid_type_error: req.t("validation.weekoff_year_number"),
      })
      .int(),
    weekoffDates: z
      .array(
        z.string().refine((val) => !isNaN(Date.parse(val)), {
          message: req.t("validation.weekoff_date_invalid"),
        })
      )
      .default([]),
  });
*/

export const weekOffDaysValidator = (req: Request) =>
  z
    .array(z.number().int().min(0).max(6))
    .max(5, { message: req.t("validation.weekoff_days_max") })
    .optional()
    .refine((arr) => !arr || arr.length === new Set(arr).size, {
      message: req.t("validation.weekoff_days_unique"),
    });

// Validator for creating or updating Guard
const guardValidator = (req: Request) =>
  z.object({
    name: z
      .string({
        required_error: req.t("validation.name_required"),
        invalid_type_error: req.t("validation.name_string"),
      })
      .min(2, req.t("validation.name_min"))
      .max(50, req.t("validation.name_max"))
      .regex(PERSON_NAME_PATTERN, req.t("validation.name_only_letters")),

    email: optionalEmailValidator(req),

    mobile: optionalMobileValidator(req),

    guardNumber: z.preprocess(
      (val) => {
        if (val === undefined || val === null || String(val).trim() === "") {
          return undefined;
        }
        return String(val).trim();
      },
      z
        .string({
          invalid_type_error: req.t("validation.guardNumber_string"),
        })
        .min(1, req.t("validation.guardNumber_min"))
        .max(30, req.t("validation.guardNumber_max"))
        .regex(/^[A-Za-z0-9-]+$/, req.t("validation.guardNumber_format"))
        .superRefine(async (guardNumber, ctx: any) => {
          const companyIdFromUser = await getCompanyId(req);
          const duplicateNumber = await guardNumberExistsInCompany(
            companyIdFromUser as string|Types.ObjectId,
            guardNumber
          );
          if (duplicateNumber) {
            ctx.addIssue({
              path: ["guardNumber"],
              message: req.t("guard.Guard_number_already_exists"),
            });
          }
        })
        .optional()
    ),

    password: z
      .string({
        required_error: req.t("validation.password_required"),
        invalid_type_error: req.t("validation.password_string"),
      })
      .min(8, req.t("validation.password_min"))
      .max(20, req.t("validation.password_max"))
      .regex(
        /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{6,20}$/,
        req.t("validation.password_complexity")
      ),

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
      .refine((val) => {
        const dob = new Date(val);
        const today = new Date();
        return dob < today;
      }, {
        message: req.t("validation.dateOfBirth_must_be_past"),
      })
      // .refine((val) => validateMinimumAge(val), {
      //   message: req.t("validation.dateOfBirth_must_be_18"),
      // })
      .transform((val) => new Date(val)),

    height: heightStringValidator(req),

    weight: weightStringValidator(req),
    // guardDocument: z
    //   .array(
    //     z.object({
    //       name: z.string(),
    //       size: z.number(),
    //       type: z.string(),
    //       path: z.string(),
    //       thumbnail: z.string().nullable(),
    //     })
    //   )
    //   .optional(),

    // language: z
    //   .string({
    //     required_error: req.t("validation.language_required"),
    //     invalid_type_error: req.t("validation.language_string"),
    //   })
    //   .min(2, req.t("validation.language_min"))
    //   .max(50, req.t("validation.language_max")),

    guardType: objectIdValidator(req, "guardType").superRefine(
      async (guardType, ctx: any) => {
        const companyIdFromUser = await getCompanyId(req);
        const guardTypeCheck = await checkValidGuardType(
          guardType,
          companyIdFromUser
        );
        if (!guardTypeCheck) {
          ctx.addIssue({
            message: req.t("guardType.GuardType_not_found"),
          });
        }
      }
    ),

    joinDate: z
      .string({
        required_error: req.t("validation.join_date_required"),
      })
      .refine((val) => isStrictYmdDate(val) || isIsoDateTime(val), {
        message: req.t("validation.join_date_invalid"),
      }),
    address: z
      .string({
        required_error: req.t("validation.address_required"),
        invalid_type_error: req.t("validation.address_string"),
      })
      .min(2, req.t("validation.address_min"))
      .max(255, req.t("validation.address_max")),

    // city: z
    //   .string({
    //     invalid_type_error: req.t("validation.city_string"),
    //   })
    //   .min(2, req.t("validation.city_min"))
    //   .max(50, req.t("validation.city_max"))
    //   .optional(),

    // state: z
    //   .string({
    //     invalid_type_error: req.t("validation.state_string"),
    //   })
    //   .min(2, req.t("validation.state_min"))
    //   .max(50, req.t("validation.state_max"))
    //   .optional(),

    country: z
      .string({
        required_error: req.t("validation.country_required"),
        invalid_type_error: req.t("validation.country_string"),
      })
      .min(2, req.t("validation.country_min"))
      .max(50, req.t("validation.country_max")),

    // street: z
    //   .string({
    //     required_error: req.t("validation.street_required"),
    //     invalid_type_error: req.t("validation.street_string"),
    //   })
    //   .min(2, req.t("validation.street_min"))
    //   .max(50, req.t("validation.street_max")),

    // zipcode: z
    //   .string({
    //     required_error: req.t("validation.zipcode_required"),
    //     invalid_type_error: req.t("validation.zipcode_string"),
    //   })
    //   .min(4, { message: req.t("validation.zipcode_min") })
    //   .max(10, { message: req.t("validation.zipcode_max") })
    //   .regex(/^[0-9A-Za-z\s-]+$/, {
    //     message: req.t("validation.zipcode_format"),
    //   }),

    notes: notesValidator(req),

    // weekoffDates: deprecated — use weekOffDays on Guard profile

    weekOffDays: weekOffDaysValidator(req),

    assetReturnEnabled: z
      .preprocess(
        (val) => {
          if (val === "" || val === null || val === undefined) return undefined;
          if (val === true || val === "true" || val === 1 || val === "1") return true;
          if (val === false || val === "false" || val === 0 || val === "0") return false;
          return val;
        },
        z.boolean().optional()
      ),

    profileImage: uploadRelativePathValidator(req, "guard.Profile_image_required").optional().nullable(),

    countryId: objectIdValidator(req, "countryId"),
    stateId: objectIdValidator(req, "stateId", true),
    cityId: objectIdValidator(req, "cityId", true),

    // New fields
    nationality: objectIdValidator(req, "nationality"),

    civilId: civilIdValidator(req),

    civilIdExpiryDate: civilIdExpiryDateValidator(req),

    passportNumber: passportNumberValidator(req).optional(),

    passportExpiryDate: passportExpiryDateValidator(req).optional(),

    drivingLicence: z
      .string()
      .trim()
      .min(5, req.t("validation.driving_licence_min"))
      .max(30, req.t("validation.driving_licence_max"))
      .regex(/^[A-Za-z0-9-]+$/, req.t("validation.driving_licence_format"))
      .optional()
      .nullable(),

    drivingLicenceExpiryDate: z
      .string()
      .refine((val) => !isNaN(Date.parse(val)), { message: req.t("validation.driving_licence_expiry_invalid") })
      .transform((val) => new Date(val))
      .optional()
      .nullable(),

    presentAddress: z
      .object({
        fullAddress: z.string().max(255).optional(),
        country: z.string().max(100).optional(),
        state: z.string().max(100).optional(),
        city: z.string().max(100).optional(),
        street: z.string().max(255).optional(),
        zipCode: z.string().max(20).optional(),
        zipcode: z.string().max(20).optional(),
      })
      .optional()
      .nullable(),

    presentAddressFull: z.string().max(255).optional().nullable(),

    presentAddressCountryId: objectIdValidator(req, "presentAddressCountryId", true).optional().nullable(),
    presentAddressStateId: objectIdValidator(req, "presentAddressStateId", true).optional().nullable(),
    presentAddressCityId: objectIdValidator(req, "presentAddressCityId", true).optional().nullable(),

    isPresentSameAsPermanent: z
      .boolean({
        invalid_type_error: req.t("validation.isPresentSameAsPermanent_invalid_type"),
      })
      .optional(),

    qualification: z
      .string()
      .trim()
      .min(2, req.t("validation.qualification_min"))
      .max(100, req.t("validation.qualification_max"))
      .optional()
      .nullable(),

    experience: z
      .number({
        invalid_type_error: req.t("validation.experience_number"),
      })
      .min(0, req.t("validation.experience_min"))
      .max(60, req.t("validation.experience_max"))
      .refine(
        (val) => val === undefined || val === null || /^\d+(\.\d{1,2})?$/.test(String(val)),
        req.t("validation.experience_decimal")
      )
      .optional()
      .nullable(),

    siteManagementId: objectIdValidator(req, "siteId", true).nullable(),
    leavePolicyId: objectIdValidator(req, "leavePolicyId"),
  }).superRefine(async (data, ctx) => {
    validateEmailOrMobileRequired(req, data, ctx);
    validateCivilIdOrPassportRequired(req, data, ctx);
    validateCivilIdExpiryWhenPresent(req, data, ctx);
    validatePassportExpiryWhenPresent(req, data, ctx);

    if (data.email) {
      const existingEmail = await emailExistsForOtherUser(data.email);
      if (existingEmail) {
        ctx.addIssue({
          path: ["email"],
          code: z.ZodIssueCode.custom,
          message: req.t("validation.email_already_exist"),
        });
      }
    }

    if (hasMobileSubscriberDigits(data.mobile)) {
      const existingMobile = await mobileExistsForOtherUser(data.mobile!);
      if (existingMobile) {
        ctx.addIssue({
          path: ["mobile"],
          code: z.ZodIssueCode.custom,
          message: req.t("validation.mobile_already_exist"),
        });
      }

      const phoneCheck = checkValidPhoneNumber(data.mobile!);
      if (!phoneCheck) {
        ctx.addIssue({
          path: ["mobile"],
          code: z.ZodIssueCode.custom,
          message: req.t("validation.mobile_invalid"),
        });
      }
    }

    await validateSiteManagementIdForCompany(req, data.siteManagementId, ctx);
    await validateLeavePolicyIdForCompany(req, data.leavePolicyId, ctx);
  });

const guardupdateValidator = (req: Request) =>
  z
    .object({
      guardId: z
        .string({
          required_error: req.t("validation.guardId_required"),
          invalid_type_error: req.t("validation.guardId_invalid_type"),
        })
        .min(24, req.t("validation.guard_id_invalid"))
        .max(24, req.t("validation.guard_id_invalid")),

      name: z
        .string({
          required_error: req.t("validation.name_required"),
          invalid_type_error: req.t("validation.name_string"),
        })
        .min(2, req.t("validation.name_min"))
        .max(50, req.t("validation.name_max"))
        .regex(PERSON_NAME_PATTERN, req.t("validation.name_only_letters")),

      email: optionalEmailValidator(req),

      mobile: optionalMobileValidator(req),

      gender: z.enum(["male", "female", "other"], {
        required_error: req.t("validation.gender_required"),
        invalid_type_error: req.t("validation.gender_enum"),
      }),

      dateOfBirth: z
        .string({
          required_error: req.t("validation.dateOfBirth_required"),
          invalid_type_error: req.t("validation.dateOfBirth_invalid_type"),
        })
        .min(1, req.t("validation.dateOfBirth_required"))
        .refine((val) => !isNaN(Date.parse(val)), {
          message: req.t("validation.dateOfBirth_invalid"),
        })
        .refine((val) => {
          const dob = new Date(val);
          const today = new Date();
          return dob < today;
        }, {
          message: req.t("validation.dateOfBirth_must_be_past"),
        })
        .transform((val) => new Date(val)),

      height: heightStringValidator(req),

      weight: weightStringValidator(req),

      guardType: objectIdValidator(req, "guardType").superRefine(
        async (guardType, ctx: any) => {
          const companyIdFromUser = await getCompanyId(req);
          const guardTypeCheck = await checkValidGuardType(
            guardType,
            companyIdFromUser
          );
          if (!guardTypeCheck) {
            ctx.addIssue({
              message: req.t("guardType.GuardType_not_found"),
            });
          }
        }
      ),

      guardNumber: z
        .string({
          required_error: req.t("validation.guardNumber_min"),
          invalid_type_error: req.t("validation.guardNumber_string"),
        })
        .trim()
        .min(1, req.t("validation.guardNumber_min"))
        .max(30, req.t("validation.guardNumber_max"))
        .regex(/^[A-Za-z0-9-]+$/, req.t("validation.guardNumber_format")),

      joinDate: z
        .string({
          required_error: req.t("validation.join_date_required"),
        })
        .refine((val) => isStrictYmdDate(val) || isIsoDateTime(val), {
          message: req.t("validation.join_date_invalid"),
        }),

      // street: z
      //   })
      //   .min(2, req.t("validation.street_min"))
      //   .max(50, req.t("validation.street_max"))
      //   .optional(),

      // city: z
      //   .string({
      //     invalid_type_error: req.t("validation.city_string"),
      //   })
      //   .min(2, req.t("validation.city_min"))
      //   .max(50, req.t("validation.city_max"))
      //   .optional(),

      // state: z
      //   .string({
      //     invalid_type_error: req.t("validation.state_string"),
      //   })
      //   .min(2, req.t("validation.state_min"))
      //   .max(50, req.t("validation.state_max"))
      //   .optional(),

      country: z
        .string({
          invalid_type_error: req.t("validation.country_string"),
        })
        .min(2, req.t("validation.country_min"))
        .max(50, req.t("validation.country_max"))
        .optional(),

      // zipcode: z
      //   .string({
      //     invalid_type_error: req.t("validation.zipcode_string"),
      //   })
      //   .min(4, { message: req.t("validation.zipcode_min") })
      //   .max(10, { message: req.t("validation.zipcode_max") })
      //   .regex(/^[0-9A-Za-z\s-]+$/, {
      //     message: req.t("validation.zipcode_format"),
      //   })
      //   .optional(),

      address: z
        .string({
          required_error: req.t("validation.address_required"),
          invalid_type_error: req.t("validation.address_string"),
        })
        .min(2, req.t("validation.address_min"))
        .max(255, req.t("validation.address_max")),

      notes: notesValidator(req),

      // weekoffDates: deprecated — use weekOffDays on Guard profile

      weekOffDays: weekOffDaysValidator(req),

      assetReturnEnabled: z
        .preprocess(
          (val) => {
            if (val === "" || val === null || val === undefined) return undefined;
            if (val === true || val === "true" || val === 1 || val === "1") return true;
            if (val === false || val === "false" || val === 0 || val === "0") return false;
            return val;
          },
          z.boolean().optional()
        ),

      profileImage: uploadRelativePathValidator(req, "guard.Profile_image_required").optional().nullable(),

      // guardDocument: z
      //   .array(
      //     z.object({
      //       name: z.string(),
      //       size: z.number(),
      //       type: z.string(),
      //       path: z.string(),
      //       thumbnail: z.string().nullable(),
      //     })
      //   )
      //   .optional(),
      removeDocument: z.array(z.string()).optional(),

      // language: z
      //   .string({
      //     invalid_type_error: req.t("validation.language_string"),
      //   })
      //   .min(2, req.t("validation.language_min"))
      //   .max(50, req.t("validation.language_max"))
      //   .optional(),

      countryId: objectIdValidator(req, "countryId"),
      stateId: objectIdValidator(req, "stateId", true),
      cityId: objectIdValidator(req, "cityId", true),

      // New fields for update
      nationality: objectIdValidator(req, "nationality"),

      civilId: civilIdValidator(req),

      civilIdExpiryDate: civilIdExpiryDateValidator(req),

      passportNumber: passportNumberValidator(req).optional(),

      passportExpiryDate: passportExpiryDateValidator(req).optional(),

      drivingLicence: z
        .string()
        .trim()
        .min(5, req.t("validation.driving_licence_min"))
        .max(30, req.t("validation.driving_licence_max"))
        .regex(/^[A-Za-z0-9-]+$/, req.t("validation.driving_licence_format"))
        .optional()
        .nullable(),

      drivingLicenceExpiryDate: z
        .string()
        .refine((val) => !isNaN(Date.parse(val)), { message: req.t("validation.driving_licence_expiry_invalid") })
        .transform((val) => new Date(val))
        .optional()
        .nullable(),

      presentAddress: z
        .object({
          fullAddress: z.string().max(255).optional(),
          country: z.string().max(100).optional(),
          state: z.string().max(100).optional(),
          city: z.string().max(100).optional(),
          street: z.string().max(255).optional(),
          zipCode: z.string().max(20).optional(),
          zipcode: z.string().max(20).optional(),
        })
        .optional()
        .nullable(),

      presentAddressFull: z.string().max(255).optional().nullable(),

      presentAddressCountryId: objectIdValidator(req, "presentAddressCountryId", true).optional().nullable(),
      presentAddressStateId: objectIdValidator(req, "presentAddressStateId", true).optional().nullable(),
      presentAddressCityId: objectIdValidator(req, "presentAddressCityId", true).optional().nullable(),

      isPresentSameAsPermanent: z
        .boolean({
          invalid_type_error: req.t("validation.isPresentSameAsPermanent_invalid_type"),
        })
        .optional(),

      qualification: z
        .string()
        .trim()
        .min(2, req.t("validation.qualification_min"))
        .max(100, req.t("validation.qualification_max"))
        .optional()
        .nullable(),

      experience: z
        .number({
          invalid_type_error: req.t("validation.experience_number"),
        })
        .min(0, req.t("validation.experience_min"))
        .max(60, req.t("validation.experience_max"))
        .refine(
          (val) => val === undefined || val === null || /^\d+(\.\d{1,2})?$/.test(String(val)),
          req.t("validation.experience_decimal")
        )
        .optional()
        .nullable(),

      siteManagementId: objectIdValidator(req, "siteId", true).nullable(),
      leavePolicyId: objectIdValidator(req, "leavePolicyId"),
    })
    .superRefine(async (data, ctx: any) => {
      validateEmailOrMobileRequired(req, data, ctx);
      validateCivilIdOrPassportRequired(req, data, ctx);
      validateCivilIdExpiryWhenPresent(req, data, ctx);
      validatePassportExpiryWhenPresent(req, data, ctx);

      const currentUser =
        data.guardId && Types.ObjectId.isValid(data.guardId)
          ? await getUserContactInfo(data.guardId)
          : null;

      if (data.email && data.guardId) {
        const emailUnchanged =
          !!currentUser?.email &&
          currentUser.email.trim().toLowerCase() === data.email.trim().toLowerCase();

        if (!emailUnchanged) {
          const existingEmail = await emailExistsForOtherUser(
            data.email,
            data.guardId
          );
          if (existingEmail) {
            ctx.addIssue({
              path: ["email"],
              code: z.ZodIssueCode.custom,
              message: req.t("validation.email_already_exist"),
            });
          }
        }
      }
      if (hasMobileSubscriberDigits(data.mobile) && data.guardId) {
        const normalizeMobile = (value: string) => value.replace(/\s+/g, "");
        const mobileUnchanged =
          !!currentUser?.mobile &&
          normalizeMobile(currentUser.mobile) === normalizeMobile(data.mobile!);

        if (!mobileUnchanged) {
          const existingMobile = await mobileExistsForOtherUser(
            data.mobile!,
            data.guardId
          );
          if (existingMobile) {
            ctx.addIssue({
              path: ["mobile"],
              message: req.t("validation.mobile_already_exist"),
            });
          }
        }

        const phoneCheck = checkValidPhoneNumber(data.mobile!);
        if (!phoneCheck) {
          ctx.addIssue({
            path: ["mobile"],
            message: req.t("validation.mobile_invalid"),
          });
        }
      }

      if (data.guardNumber?.trim() && data.guardId) {
        const companyIdFromUser = await getCompanyId(req);
        const duplicateNumber = await guardNumberExistsInCompany(
          companyIdFromUser as Types.ObjectId | string,
          data.guardNumber,
          data.guardId
        );
        if (duplicateNumber) {
          ctx.addIssue({
            path: ["guardNumber"],
            message: req.t("guard.Guard_number_already_exists"),
          });
        }
      }

      if (data.guardType) {
        const companyIdFromUser = await getCompanyId(req);
        const guardTypeCheck = await checkValidGuardType(
          data.guardType,
          companyIdFromUser
        );
        if (!guardTypeCheck) {
          ctx.addIssue({
            path: ["guardType"],
            message: req.t("guardType.GuardType_not_found"),
          });
        }
      }

      // Date of Birth validations
      if (data.dateOfBirth) {
        const dob = new Date(data.dateOfBirth);
        const today = new Date();

        // Check if date is in the past
        if (dob >= today) {
          ctx.addIssue({
            path: ["dateOfBirth"],
            message: req.t("validation.dateOfBirth_must_be_past"),
          });
        }

        // Check minimum age requirement
        // if (!validateMinimumAge(data.dateOfBirth.toISOString())) {
        //   ctx.addIssue({
        //     path: ["dateOfBirth"],
        //     message: req.t("validation.dateOfBirth_must_be_18"),
        //   });
        // }
      }

      await validateSiteManagementIdForCompany(req, data.siteManagementId, ctx);
      await validateLeavePolicyIdForCompany(req, data.leavePolicyId, ctx);
    });

// const guardStatusValidator = (req: Request) =>
//   z
//     .object({
//       guardId: objectIdValidator(req, "guardId"),
//       isActive: z.number({
//         required_error: req.t("validation.is_active_required"),
//         invalid_type_error: req.t("validation.is_active_number"),
//       }),
//     })
//     .superRefine((data, ctx: any) => {
//       if (![1, 2].includes(data.isActive)) {
//         ctx.addIssue({
//           path: ["isActive"],
//           message: req.t("validation.invalid_status_value"),
//         });
//       }
//     });

export default {
  guardTypeValidator,
  updateGuardTypeValidator,
  guardValidator,
  guardupdateValidator,
  // guardStatusValidator
};
