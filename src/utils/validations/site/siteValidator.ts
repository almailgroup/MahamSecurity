import { z } from "zod";
import { Request } from "express";
import { objectIdValidator } from "../common/commonValidator";
import {
  emailExistsForOtherUser,
  mobileExistsForOtherUser,
} from "../../helper/userHelper";
import { checkValidPhoneNumber } from "../../helper/commonHelper";

const siteValidator = (req: Request) =>
  z.object({
    name: z
      .string({
        required_error: req.t("validation.name_required"),
        invalid_type_error: req.t("validation.name_string"),
      })
      .min(2, req.t("validation.name_min"))
      .max(50, req.t("validation.name_max"))
      .regex(/^[a-zA-Z0-9\s_-]+$/, {
        message: req.t("validation.name_format"),
      }),

    email: z
      .string({ required_error: req.t("validation.email_required") })
      .trim()
      .email(req.t("validation.email_invalid"))
      .min(1, req.t("validation.email_required"))
      .max(100, req.t("validation.email_max"))
      .superRefine(async (email, ctx: any) => {
        const existingEmail = await emailExistsForOtherUser(email);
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
        /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{6,20}$/,
        req.t("validation.password_complexity")
      ),

    mobile: z
      .string({
        required_error: req.t("validation.phone_required"),
        invalid_type_error: req.t("validation.phone_string"),
      })
      .min(8, req.t("validation.phone_min"))
      .max(20, req.t("validation.phone_max"))
      .superRefine(async (mobile, ctx: any) => {
        const existingMobile = await mobileExistsForOtherUser(mobile);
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
      // .min(2, req.t("validation.city_min"))
      // .max(50, req.t("validation.city_max"))
      .optional(),

    state: z
      .string({
        invalid_type_error: req.t("validation.state_string"),
      })
      // .min(2, req.t("validation.state_min"))
      // .max(50, req.t("validation.state_max"))
      .optional(),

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

    countryId: objectIdValidator(req, "countryId"),
    stateId: objectIdValidator(req, "stateId", true),
    cityId: objectIdValidator(req, "cityId", true),

    latitude: z.coerce
      .number({
        invalid_type_error: req.t("validation.latitude_invalid"),
      })
      .min(-90, req.t("validation.latitude_range"))
      .max(90, req.t("validation.latitude_range")),
    longitude: z.coerce
      .number({
        invalid_type_error: req.t("validation.longitude_invalid"),
      })
      .min(-180, req.t("validation.longitude_range"))
      .max(180, req.t("validation.longitude_range")),

    allowedRadius: z.coerce
      .number({
        invalid_type_error: req.t("validation.allowed_radius_invalid"),
        required_error: req.t("validation.allowed_radius_required"),
      })
      .min(0.001, req.t("validation.allowed_radius_min"))
      .max(100, req.t("validation.allowed_radius_max")),

    selfieReminderCount: z.coerce
      .number()
      .int()
      .min(0)
      .max(20)
      .optional()
      .nullable(),
    selfieActionTimeoutMinutes: z.coerce
      .number()
      .int()
      .min(1)
      .max(120)
      .optional()
      .nullable(),

    // coordinates: z
    //   .array(z.number(), {
    //     required_error: req.t("validation.coordinates_required"),
    //     invalid_type_error: req.t("validation.coordinates_array_invalid"),
    //   })
    //   .length(2, req.t("validation.coordinates_length")),
  });

const siteUpdateValidator = (req: Request) =>
  z
    .object({
      siteId: objectIdValidator(req, "siteId"),
      name: z
        .string({
          invalid_type_error: req.t("validation.name_string"),
        })
        .min(2, req.t("validation.name_min"))
        .max(50, req.t("validation.name_max"))
        .regex(/^[a-zA-Z0-9\s_-]+$/, {
          message: req.t("validation.name_format"),
        })
        .optional(),

      email: z.string().trim().email(req.t("validation.invalid_email")).optional(),

      mobile: z
        .string({
          invalid_type_error: req.t("validation.phone_string"),
        })
        .min(8, req.t("validation.phone_min"))
        .max(20, req.t("validation.phone_max"))
        .optional(),

      address: z
        .string({
          invalid_type_error: req.t("validation.address_string"),
        })
        .min(2, req.t("validation.address_min"))
        .max(255, req.t("validation.address_max"))
        .optional(),

      city: z
        .string({
          invalid_type_error: req.t("validation.city_string"),
        })
        // .min(2, req.t("validation.city_min"))
        // .max(50, req.t("validation.city_max"))
        .optional(),

      state: z
        .string({
          invalid_type_error: req.t("validation.state_string"),
        })
        // .min(2, req.t("validation.state_min"))
        // .max(50, req.t("validation.state_max"))
        .optional(),

      country: z
        .string({
          invalid_type_error: req.t("validation.country_string"),
        })
        .min(2, req.t("validation.country_min"))
        .max(50, req.t("validation.country_max"))
        .optional(),

      // street: z
      //   .string({
      //     invalid_type_error: req.t("validation.street_string"),
      //   })
      //   .min(2, req.t("validation.street_min"))
      //   .max(50, req.t("validation.street_max"))
      //   .optional(),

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

      countryId: objectIdValidator(req, "countryId", true).optional(),
      stateId: objectIdValidator(req, "stateId", true).optional(),
      cityId: objectIdValidator(req, "cityId", true).optional(),

      latitude: z.union([z.number(), z.string()]).optional(),
      longitude: z.union([z.number(), z.string()]).optional(),

      allowedRadius: z.coerce
        .number({
          invalid_type_error: req.t("validation.allowed_radius_invalid"),
        })
        .min(0.001, req.t("validation.allowed_radius_min"))
        .max(100, req.t("validation.allowed_radius_max"))
        .optional(),

      selfieReminderCount: z.coerce
        .number()
        .int()
        .min(0)
        .max(20)
        .optional()
        .nullable(),
      selfieActionTimeoutMinutes: z.coerce
        .number()
        .int()
        .min(1)
        .max(120)
        .optional()
        .nullable(),

      // coordinates: z
      //   .array(z.number(), {
      //     invalid_type_error: req.t("validation.coordinates_array_invalid"),
      //   })
      //   .length(2, req.t("validation.coordinates_length"))
      //   .optional(),
    })
    .superRefine(async (data, ctx: any) => {
      // Check email exist
      if (data.email && data.siteId) {
        const existingEmail = await emailExistsForOtherUser(
          data.email,
          data.siteId
        );
        if (existingEmail) {
          ctx.addIssue({
            path: ["email"],
            message: req.t("validation.email_already_exist"),
          });
        }
      }

      // Chcek mobile exist
      if (data.mobile && data.siteId) {
        const existingMobile = await mobileExistsForOtherUser(
          data.mobile,
          data.siteId
        );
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

      const latRaw = (data as { latitude?: unknown; longitude?: unknown }).latitude;
      const lngRaw = (data as { latitude?: unknown; longitude?: unknown }).longitude;
      const hasLat =
        latRaw !== undefined &&
        latRaw !== null &&
        !(typeof latRaw === "string" && String(latRaw).trim() === "");
      const hasLng =
        lngRaw !== undefined &&
        lngRaw !== null &&
        !(typeof lngRaw === "string" && String(lngRaw).trim() === "");
      if (hasLat !== hasLng) {
        ctx.addIssue({
          path: ["latitude"],
          message: req.t("validation.latitude_longitude_both"),
        });
      } else if (hasLat && hasLng) {
        const lat = typeof latRaw === "number" ? latRaw : parseFloat(String(latRaw));
        const lng = typeof lngRaw === "number" ? lngRaw : parseFloat(String(lngRaw));
        if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
          ctx.addIssue({
            path: ["latitude"],
            message: req.t("validation.latitude_invalid"),
          });
        }
        if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
          ctx.addIssue({
            path: ["longitude"],
            message: req.t("validation.longitude_invalid"),
          });
        }
      }
    });

const siteStatusValidator = (req: Request) =>
  z
    .object({
      siteId: objectIdValidator(req, "siteId"),
      isActive: z.number({
        required_error: req.t("validation.is_active_required"),
        invalid_type_error: req.t("validation.is_active_number"),
      }),
    })
    .superRefine((data, ctx: any) => {
      if (![1, 2].includes(data.isActive)) {
        ctx.addIssue({
          path: ["isActive"],
          message: req.t("validation.invalid_status_value"),
        });
      }
    });

export default {
  siteValidator,
  siteUpdateValidator,
  siteStatusValidator,
};
