import { z } from "zod";
import { Request } from "express";
import { Purpose } from "../../../models/visitorModel";
import { objectIdValidator, PERSON_NAME_PATTERN } from "../common/commonValidator";
import { checkValidPhoneNumber } from "../../helper/commonHelper";

// Helper function to handle empty strings
const preprocessEmptyToUndefined = (val: unknown) =>
  val === "" || val === null ? undefined : val;

const preprocessBooleanOptional = (val: unknown) => {
  if (val === "" || val === null || val === undefined) return undefined;
  if (val === "true" || val === true) return true;
  if (val === "false" || val === false) return false;
  return val;
};

const visitorDocumentObjectSchema = (req: Request, requiredError?: string) =>
  z.object(
    {
      fileUrl: z.preprocess(
        preprocessEmptyToUndefined,
        z
          .string({
            required_error: req.t("attendance.Check_in_image_required"),
          })
          .min(1, req.t("attendance.Check_in_image_required"))
      ),
      fileType: z.string().optional(),
      fileSize: z.number().optional(),
      name: z.string().optional(),
      thumbnail: z.string().optional().nullable(),
    },
    requiredError ? { required_error: requiredError } : undefined
  );

const visitorDocumentUpdateSchema = (req: Request, requiredError?: string) =>
  z.union(
    [
      z.string().min(1, req.t("attendance.Check_in_image_required")),
      visitorDocumentObjectSchema(req, requiredError),
    ],
    requiredError
      ? {
          errorMap: () => ({ message: requiredError }),
        }
      : undefined
  );

const visitorDocumentArraySchema = (req: Request, fieldName: string) =>
  z.array(visitorDocumentObjectSchema(req))
    .min(1, req.t(`visitor.${fieldName}_required`))
    .max(2, req.t(`visitor.${fieldName}_max_two`));

// For update: no min(1) at schema level — min check is done conditionally in superRefine
const visitorDocumentUpdateArraySchema = (req: Request, fieldName: string) =>
  z.array(
    z.union([
      z.string().min(1), // Existing ObjectId
      visitorDocumentObjectSchema(req), // New upload
    ])
  ).max(2, req.t(`visitor.${fieldName}_max_two`));

const vehicleItemSchema = (req: Request) =>
  z.object({
    vehicleNo: z.preprocess(
      preprocessEmptyToUndefined,
      z
        .string()
        .trim()
        .min(2, req.t("validation.vehicle_no_min"))
        .max(50, req.t("validation.vehicle_no_max"))
        .regex(/^[A-Za-z0-9\- ]+$/, req.t("validation.vehicle_no_alphanumeric"))
    ),
    vehicleImage: z.preprocess(
      (val) => (val === "" || val === null ? undefined : val),
      visitorDocumentObjectSchema(req)
    ),
  });

const vehicleUpdateItemSchema = (req: Request) =>
  z.object({
    vehicleNo: z.preprocess(
      preprocessEmptyToUndefined,
      z
        .string()
        .trim()
        .min(2, req.t("validation.vehicle_no_min"))
        .max(50, req.t("validation.vehicle_no_max"))
        .regex(/^[A-Za-z0-9\- ]+$/, req.t("validation.vehicle_no_alphanumeric"))
    ),
    vehicleImage: z.preprocess(
      (val) => (val === "" || val === null ? undefined : val),
      visitorDocumentObjectSchema(req)
    ),
  });

const hasValidVehicleImage = (vehicleImage: unknown): boolean => {
  if (typeof vehicleImage === "string") {
    return vehicleImage.trim().length > 0;
  }

  if (vehicleImage && typeof vehicleImage === "object" && !Array.isArray(vehicleImage)) {
    const fileUrl = (vehicleImage as { fileUrl?: unknown }).fileUrl;
    return typeof fileUrl === "string" && fileUrl.trim().length > 0;
  }

  return false;
};

const validateVehiclesWhenRequired = (
  req: Request,
  data: {
    hasVehicle?: boolean;
    vehicles?: Array<{ vehicleNo?: string; vehicleImage?: unknown }>;
  },
  ctx: z.RefinementCtx,
  requireVehicles: boolean
) => {
  if (data.hasVehicle !== true) {
    return; // vehicles irrelevant when hasVehicle is false
  }

  if (requireVehicles && (!Array.isArray(data.vehicles) || data.vehicles.length === 0)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: req.t("validation.vehicle_no_required"),
      path: ["vehicles"],
    });
    return;
  }

  if (!Array.isArray(data.vehicles)) {
    return;
  }

  const seenVehicleNos = new Map<string, number>();

  data.vehicles.forEach((vehicle, index) => {
    if (!vehicle?.vehicleNo?.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: req.t("validation.vehicle_no_required"),
        path: ["vehicles", index, "vehicleNo"],
      });
    } else {
      const normalizedNo = vehicle.vehicleNo.trim().toUpperCase().replace(/\s+/g, " ");
      const firstIndex = seenVehicleNos.get(normalizedNo);
      if (firstIndex !== undefined) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: req.t("validation.vehicle_no_duplicate"),
          path: ["vehicles", index, "vehicleNo"],
        });
      } else {
        seenVehicleNos.set(normalizedNo, index);
      }
    }
    if (!hasValidVehicleImage(vehicle?.vehicleImage)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: req.t("attendance.Check_in_image_required"),
        path: ["vehicles", index, "vehicleImage"],
      });
    }
  });
};

export const visitorValidator = (req: Request) =>
  z
    .object({
      site: z
        .string({
          required_error: req.t("validation.site_required"),
        })
        .min(2, req.t("validation.site_required")),
      name: z.preprocess(
        preprocessEmptyToUndefined,
        z
          .string({
            required_error: req.t("validation.name_required"),
          })
          .trim()
          .min(2, req.t("validation.name_min"))
          .max(255, req.t("validation.name_max"))
          .regex(PERSON_NAME_PATTERN, req.t("validation.name_no_special_characters"))
      ),
      mobile: z.preprocess(
        preprocessEmptyToUndefined,
        z.string().trim().refine(
          (mobile) => !mobile || checkValidPhoneNumber(mobile),
          req.t("validation.mobile_invalid")
        ).optional()
      ),
      civilId: z.preprocess(
        preprocessEmptyToUndefined,
        z
          .string()
          .trim()
          .regex(/^\d{12}$/, req.t("validation.civil_id_digits_max"))
          .optional()
      ),
      civilIdImages: z.preprocess(
        (val) => (val === "" || val === null || val === undefined ? undefined : val),
        visitorDocumentArraySchema(req, "civil_id_images").optional()
      ),
      email: z.preprocess(
        preprocessEmptyToUndefined,
        z.string().trim().email(req.t("validation.invalid_email")).optional()
      ),
      checkIn: z.preprocess(
        (val) => {
          const processed = preprocessEmptyToUndefined(val);
          return processed ? new Date(processed as string) : undefined;
        },
        z
          .date({
            invalid_type_error: req.t("validation.checkIn_invalid"),
          })
          .optional()
      ),
      purpose: z.preprocess(
        preprocessEmptyToUndefined,
        z.nativeEnum(Purpose, {
          required_error: req.t("validation.purpose_required"),
          invalid_type_error: req.t("validation.purpose_invalid"),
        })
      ),
      reason: z.preprocess(
        preprocessEmptyToUndefined,
        z
          .string()
          .trim()
          .min(2, req.t("visitor.reason_min") || req.t("validation.reason_too_short"))
          .max(255, req.t("visitor.reason_max") || req.t("validation.reason_too_long"))
          .optional()
      ),
      hasVehicle: z.preprocess(
        preprocessBooleanOptional,
        z.boolean({ required_error: req.t("validation.hasVehicle_required") })
      ),
      vehicles: z.preprocess(
        (val) => (val === "" || val === null || val === undefined ? undefined : val),
        z.array(vehicleItemSchema(req)).optional()
      ),
      notes: z.preprocess(
        preprocessEmptyToUndefined,
        z
          .string({
            required_error: req.t("validation.notes_required"),
          })
          .trim()
          .min(2, req.t("validation.notes_min"))
          .max(255, req.t("validation.notes_max"))
      ),
      passportNumber: z.preprocess(
        preprocessEmptyToUndefined,
        z
          .string()
          .trim()
          .min(7, req.t("validation.passport_number_min", { count: 7 }))
          .max(10, req.t("validation.passport_number_max", { count: 10 }))
          .regex(/^[A-Za-z0-9]+$/, req.t("validation.passport_number_format"))
          .optional()
      ),
      passportImages: z.preprocess(
        (val) => (val === "" || val === null || val === undefined ? undefined : val),
        visitorDocumentArraySchema(req, "passport_images").optional()
      ),
    })
    .superRefine((data, ctx) => {
      validateVehiclesWhenRequired(req, data, ctx, true);

      if (Number(data.purpose) === Purpose.Other) {
        if (!data.reason || !String(data.reason).trim()) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["reason"],
            message: req.t("visitor.reason_required") || req.t("validation.reason_required"),
          });
        }
      }

      if (!data.mobile && !data.email) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["email"],
          message: req.t("validation.email_required"),
        });
      }

      if (!data.civilId && !data.passportNumber) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["civilId"],
          message: req.t("validation.civil_id_or_passport_required"),
        });
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["passportNumber"],
          message: req.t("validation.civil_id_or_passport_required"),
        });
      }

      // Validate civilId requires civilIdImages
      if (data.civilId && data.civilId.trim() !== "") {
        if (!Array.isArray(data.civilIdImages) || data.civilIdImages.length === 0) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["civilIdImages"],
            message: req.t("visitor.civil_id_images_required"),
          });
        }
      }

      // Validate passportNumber requires passportImages
      if (data.passportNumber && data.passportNumber.trim() !== "") {
        if (!Array.isArray(data.passportImages) || data.passportImages.length === 0) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["passportImages"],
            message: req.t("visitor.passport_images_required"),
          });
        }
      }
    });

export const visitorUpdateValidator = (req: Request) =>
  z
    .object({
      visitorId: objectIdValidator(req, "visitorId"),
      name: z.preprocess(
        preprocessEmptyToUndefined,
        z
          .string({
            required_error: req.t("validation.name_required"),
          })
          .trim()
          .min(2, req.t("validation.name_min"))
          .max(255, req.t("validation.name_max"))
          .regex(PERSON_NAME_PATTERN, req.t("validation.name_no_special_characters"))
          .optional()
      ),
      mobile: z.preprocess(
        preprocessEmptyToUndefined,
        z.string().trim().optional()
      ),
      civilId: z.preprocess(
        preprocessEmptyToUndefined,
        z
          .string()
          .trim()
          .regex(/^\d{12}$/, req.t("validation.civil_id_digits_max"))
          .optional()
      ),
      civilIdImages: z.preprocess(
        (val) => (val === "" || val === null || val === undefined ? undefined : val),
        visitorDocumentUpdateArraySchema(req, "civil_id_images").optional()
      ),
      email: z.preprocess(
        preprocessEmptyToUndefined,
        z.string().trim().email(req.t("validation.invalid_email")).optional()
      ),
      checkIn: z.preprocess(
        (val) => {
          const processed = preprocessEmptyToUndefined(val);
          return processed ? new Date(processed as string) : undefined;
        },
        z
          .date({
            invalid_type_error: req.t("validation.checkIn_invalid"),
          })
          .optional()
      ),
      checkOut: z.preprocess(
        (val) => {
          const processed = preprocessEmptyToUndefined(val);
          return processed ? new Date(processed as string) : undefined;
        },
        z
          .date({
            invalid_type_error: req.t("validation.checkOut_invalid"),
          })
          .optional()
      ),
      purpose: z.preprocess(
        preprocessEmptyToUndefined,
        z.nativeEnum(Purpose, {
          required_error: req.t("validation.purpose_required"),
          invalid_type_error: req.t("validation.purpose_invalid"),
        }).optional()
      ),
      reason: z.preprocess(
        preprocessEmptyToUndefined,
        z
          .string()
          .trim()
          .min(2, req.t("visitor.reason_min") || req.t("validation.reason_too_short"))
          .max(255, req.t("visitor.reason_max") || req.t("validation.reason_too_long"))
          .optional()
      ),
      hasVehicle: z.preprocess(
        preprocessBooleanOptional,
        z.boolean({ required_error: req.t("validation.hasVehicle_required") }).optional()
      ),
      vehicles: z.preprocess(
        (val) => (val === "" || val === null || val === undefined ? undefined : val),
        z.array(vehicleUpdateItemSchema(req)).optional()
      ),
      notes: z.preprocess(
        preprocessEmptyToUndefined,
        z
          .string({
            required_error: req.t("validation.notes_required"),
          })
          .trim()
          .min(2, req.t("validation.notes_min"))
          .max(255, req.t("validation.notes_max"))
          .optional()
      ),
      passportNumber: z.preprocess(
        preprocessEmptyToUndefined,
        z
          .string()
          .trim()
          .min(7, req.t("validation.passport_number_min", { count: 7 }))
          .max(10, req.t("validation.passport_number_max", { count: 10 }))
          .regex(/^[A-Za-z0-9]+$/, req.t("validation.passport_number_format"))
          .optional()
      ),
      passportImages: z.preprocess(
        (val) => (val === "" || val === null || val === undefined ? undefined : val),
        visitorDocumentUpdateArraySchema(req, "passport_images").optional()
      ),
    })
    .superRefine((data, ctx) => {
      validateVehiclesWhenRequired(req, data, ctx, false);

      if (data.purpose !== undefined && Number(data.purpose) === Purpose.Other) {
        if (!data.reason || !String(data.reason).trim()) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["reason"],
            message: req.t("visitor.reason_required") || req.t("validation.reason_required"),
          });
        }
      }

      // At least one of civilId or passportNumber must always be provided in update
      const civilIdBeingCleared = data.civilId !== undefined && (!data.civilId || data.civilId.trim() === "");
      const passportBeingCleared = data.passportNumber !== undefined && (!data.passportNumber || data.passportNumber.trim() === "");
      const civilIdBeingSet = data.civilId !== undefined && data.civilId && data.civilId.trim() !== "";
      const passportBeingSet = data.passportNumber !== undefined && data.passportNumber && data.passportNumber.trim() !== "";

      // Neither provided in request at all
      if ((data.civilId == null || data.civilId === "") && (data.passportNumber == null || data.passportNumber === "")) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["civilId"],
          message: req.t("validation.civil_id_or_passport_required"),
        });
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["passportNumber"],
          message: req.t("validation.civil_id_or_passport_required"),
        });
        return;
      }

      // Both provided but both cleared — at least one must remain
      if (civilIdBeingCleared && passportBeingCleared) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["civilId"],
          message: req.t("validation.civil_id_or_passport_required"),
        });
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["passportNumber"],
          message: req.t("validation.civil_id_or_passport_required"),
        });
        return;
      }

      // Validate civilId requires civilIdImages (only when civilId is being set)
      if (civilIdBeingSet) {
        if (!Array.isArray(data.civilIdImages) || data.civilIdImages.length === 0) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["civilIdImages"],
            message: req.t("visitor.civil_id_images_required"),
          });
        }
      }

      // Validate passportNumber requires passportImages (only when passportNumber is being set)
      if (passportBeingSet) {
        if (!Array.isArray(data.passportImages) || data.passportImages.length === 0) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["passportImages"],
            message: req.t("visitor.passport_images_required"),
          });
        }
      }
    });

export const visitorScanValidator = (req: Request) =>
  z.object({
    visitorId: z
      .string({
        required_error: req.t("visitor.visitor_id_invalid"),
      })
      .trim()
      .min(1, req.t("visitor.visitor_id_invalid")),
    location: z
      .string({
        required_error: req.t("validation.location_required"),
      })
      .trim()
      .min(2, req.t("validation.location_min"))
      .max(100, req.t("validation.location_max")),
  });

export default {
  visitorValidator,
  visitorUpdateValidator,
  visitorScanValidator,
};
