import { z } from "zod";
import { Request } from "express";
import moment from "moment-timezone";
import { emailExistsForOtherUser, mobileExistsForOtherUser } from "../../helper/userHelper";
import { checkValidPhoneNumber } from "../../helper/commonHelper";
import { objectIdValidator, PERSON_NAME_PATTERN, uploadRelativePathValidator } from "../common/commonValidator";

export const companyValidator = (req: Request) =>
  z.object({
    packageId: objectIdValidator(req, "packageId"),
    profileImage: uploadRelativePathValidator(req, "guard.Profile_image_required")
      .optional()
      .nullable(),
    name: z.preprocess(
      (val) => val === "" ? undefined : val,
      z.string({
        required_error: req.t("validation.name_required"),
      })
        .min(2, req.t("validation.name_min"))
        .max(100, req.t("validation.name_max"))
        .regex(PERSON_NAME_PATTERN, req.t("validation.name_no_special_characters")),
    ),
    cmpName: z.preprocess(
      (val) => val === "" ? undefined : val,
      z.string({
        required_error: req.t("validation.companyName_required"),
      })
        .trim()
        .min(2, req.t("validation.companyName_min_length"))
        .max(100, req.t("validation.companyName_max_length"))
        .regex(
          /^(?=.*\p{L})[\p{L}\p{M}0-9\s.&'\-()]+$/u,
          req.t("validation.companyName_invalid")
        )
    ),

    email: z
      .string({ required_error: req.t("validation.email_required") })
      .trim()
      .email(req.t("validation.email_invalid"))
      .min(1, req.t("validation.email_required"))
      .max(100, req.t("validation.email_max"))
      .superRefine(async (email, ctx: any) => {
        const existingEmail = await emailExistsForOtherUser(email)
        if (existingEmail) {
          ctx.addIssue({
            message: req.t("validation.email_already_exist"),
          });
        }
      }),

    password: z
      .string({
        required_error: req.t("validation.password_required"),
        invalid_type_error: req.t("validation.password_string"),
      })
      .min(8, req.t("validation.password_min"))
      .max(20, req.t("validation.password_max"))
      .regex(
        /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,20}$/,
        req.t("validation.password_complexity")
      ),

    mobile: z.string({
      required_error: req.t("validation.phone_required"),
      invalid_type_error: req.t("validation.phone_string"),
    }).min(8, req.t("validation.phone_min")).max(20, req.t("validation.phone_max"))
      .superRefine(async (mobile, ctx: any) => {
        const existingMobile = await mobileExistsForOtherUser(mobile)
        if (existingMobile) {
          ctx.addIssue({
            message: req.t("validation.mobile_already_exist"),
          });
        }
      })
      .superRefine(async (mobile, ctx: any) => {
        const phoneCheck = checkValidPhoneNumber(mobile);
        if (!phoneCheck) {
          ctx.addIssue({
            message: req.t("validation.mobile_invalid"),
          });
        }
      }),
    expiryDate: z.preprocess(
      (val) => {
        if (typeof val === "string" || val instanceof Date) {
          const parsed = new Date(val);
          return isNaN(parsed.getTime()) ? undefined : parsed;
        }
        return undefined;
      },
      z.date({
        required_error: req.t("validation.expiry_date_required"),
        invalid_type_error: req.t("validation.invalid_expiry_date"),
      })
    ),
    attendanceTimezone: z
      .string({
        invalid_type_error: req.t("validation.timezone_string"),
      })
      .trim()
      .refine((value) => !value || !!moment.tz.zone(value), {
        message: req.t("validation.timezone_invalid"),
      })
      .optional()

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
    packageId: objectIdValidator(req, "packageId"),
    userId: objectIdValidator(req, "userId"),
    profileImage: uploadRelativePathValidator(req, "guard.Profile_image_required")
      .optional()
      .nullable(),
    name: z.preprocess(
      (val) => val === "" ? undefined : val,
      z.string({
        required_error: req.t("validation.name_required"),
      })
        .min(2, req.t("validation.name_min"))
        .max(100, req.t("validation.name_max"))
        .regex(PERSON_NAME_PATTERN, req.t("validation.name_no_special_characters")),
    ),
    cmpName: z.preprocess(
      (val) => val === "" ? undefined : val,
      z.string({
        required_error: req.t("validation.companyName_required"),
      })
        .trim()
        .min(2, req.t("validation.companyName_min_length"))
        .max(100, req.t("validation.companyName_max_length"))
        .regex(
          /^(?=.*\p{L})[\p{L}\p{M}0-9\s.&'\-()]+$/u,
          req.t("validation.companyName_invalid")
        )
    ),
    email: z
      .string({ required_error: req.t("validation.email_required") })
      .trim()
      .email(req.t("validation.email_invalid"))
      .min(1, req.t("validation.email_required"))
      .max(100, req.t("validation.email_max")),
    mobile: z.string({
      required_error: req.t("validation.phone_required"),
      invalid_type_error: req.t("validation.phone_string"),
    }).min(8, req.t("validation.phone_min")).max(20, req.t("validation.phone_max")),
    expiryDate: z.preprocess(
      (val) => {
        if (typeof val === "string" || val instanceof Date) {
          const parsed = new Date(val);
          return isNaN(parsed.getTime()) ? undefined : parsed;
        }
        return undefined;
      },
      z.date({
        required_error: req.t("validation.expiry_date_required"),
        invalid_type_error: req.t("validation.invalid_expiry_date"),
      })
    ),
    attendanceTimezone: z
      .string({
        invalid_type_error: req.t("validation.timezone_string"),
      })
      .trim()
      .refine((value) => !value || !!moment.tz.zone(value), {
        message: req.t("validation.timezone_invalid"),
      })
      .optional()
  }).superRefine(async (data, ctx: any) => {
    // Check email exist
    if (data.email && data.userId) {
      const existingEmail = await emailExistsForOtherUser(data.email, data.userId);
      if (existingEmail) {
        ctx.addIssue({
          path: ["email"],
          message: req.t("validation.email_already_exist"),
        });
      }
    }

    // Chcek mobile exist
    if (data.mobile && data.userId) {
      const existingMobile = await mobileExistsForOtherUser(data.mobile, data.userId);
      if (existingMobile) {
        ctx.addIssue({
          path: ["mobile"],
          message: req.t("validation.mobile_already_exist"),
        });
      }

      const phoneCheck = checkValidPhoneNumber(data.mobile);
      if (!phoneCheck) {
        ctx.addIssue({
          path: ["mobile"],
          message: req.t("validation.mobile_invalid"),
        });
      }
    }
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
    address: z
      .string({
        required_error: req.t("validation.address_required"),
        invalid_type_error: req.t("validation.address_string"),
      })
      .min(2, req.t("validation.address_min"))
      .max(255, req.t("validation.address_max")),

    city: z
      .string({
        invalid_type_error: req.t("validation.city_string"),
      })
      .optional(),


    state: z
      .string({
        invalid_type_error: req.t("validation.state_string"),
      })
      .optional(),

    country: z
      .string({
        required_error: req.t("validation.country_required"),
        invalid_type_error: req.t("validation.country_string"),
      })
      .min(2, req.t("validation.country_min"))
      .max(50, req.t("validation.country_max")),
    zipcode: z
      .string({
        required_error: req.t("validation.zipcode_required"),
        invalid_type_error: req.t("validation.zipcode_string"),
      })
      .min(4, { message: req.t("validation.zipcode_min") })
      .max(10, { message: req.t("validation.zipcode_max") })
      .regex(/^[0-9A-Za-z\s-]+$/, {
        message: req.t("validation.zipcode_format"),
      }),

    countryId: objectIdValidator(req, "countryId"),
    stateId: objectIdValidator(req, "stateId", true).optional(),
    cityId: objectIdValidator(req, "cityId", true).optional(),
    attendanceTimezone: z
      .string({
        invalid_type_error: req.t("validation.timezone_string"),
      })
      .trim()
      .refine((value) => !value || !!moment.tz.zone(value), {
        message: req.t("validation.timezone_invalid"),
      })
      .optional(),
  });
export default {
  companyValidator,
  companySettingsValidator,
  updatedcompanyValidator,
  generalSettingValidator
};