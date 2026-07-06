import { z } from "zod";
import { Request } from "express";
import { Purpose } from "../../../models/visitorModel";
import { objectIdValidator } from "../common/commonValidator";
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

const vehicleItemSchema = (req: Request) =>
  z.object({
    vehicleNo: z.preprocess(
      preprocessEmptyToUndefined,
      z
        .string()
        .min(2, req.t("validation.vehicle_no_min"))
        .max(50, req.t("validation.vehicle_no_max"))
        .regex(/^[A-Za-z0-9]+$/, req.t("validation.vehicle_no_alphanumeric"))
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
        .min(2, req.t("validation.vehicle_no_min"))
        .max(50, req.t("validation.vehicle_no_max"))
        .regex(/^[A-Za-z0-9]+$/, req.t("validation.vehicle_no_alphanumeric"))
    ),
    vehicleImage: z.preprocess(
      preprocessEmptyToUndefined,
      visitorDocumentUpdateSchema(req).optional()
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

  data.vehicles.forEach((vehicle, index) => {
    if (!vehicle?.vehicleNo?.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: req.t("validation.vehicle_no_required"),
        path: ["vehicles", index, "vehicleNo"],
      });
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
          .min(2, req.t("validation.name_min"))
          .max(255, req.t("validation.name_max"))
      ),
      mobile: z.preprocess(
        preprocessEmptyToUndefined,
        z.string().optional()
      ).superRefine(async (mobile, ctx: any) => {
        if (mobile) {
          const phoneCheck = checkValidPhoneNumber(mobile);
          if (!phoneCheck) {
            ctx.addIssue({
              message: req.t("validation.mobile_invalid"),
            });
          }
        }
      }),
      civilId: z.preprocess(
        preprocessEmptyToUndefined,
        z
          .string()
          .min(8, req.t("validation.civil_id_min", { count: 8 }))
          .max(20, req.t("validation.civil_id_max", { count: 20 }))
          .regex(/^[A-Za-z0-9]+$/, req.t("validation.civil_id_format"))
          .optional()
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
      documentImage: z.preprocess(
        (val) => (val === "" || val === null ? undefined : val),
        visitorDocumentObjectSchema(req, req.t("validation.document_image_required"))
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
          .min(2, req.t("validation.notes_min"))
          .max(255, req.t("validation.notes_max"))
      ),
      passportNumber: z.preprocess(
        preprocessEmptyToUndefined,
        z
          .string()
          .min(7, req.t("validation.passport_number_min", { count: 7 }))
          .max(10, req.t("validation.passport_number_max", { count: 10 }))
          .regex(/^[A-Za-z0-9]+$/, req.t("validation.passport_number_format"))
          .optional()
      ),
    })
    .superRefine((data, ctx) => {
      validateVehiclesWhenRequired(req, data, ctx, true);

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
          path: ["passportNumber"],
          message: req.t("validation.passport_number_required"),
        });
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
          .min(2, req.t("validation.name_min"))
          .max(255, req.t("validation.name_max"))
      ),
      mobile: z.preprocess(
        preprocessEmptyToUndefined,
        z.string().optional()
      ),
      civilId: z.preprocess(
        preprocessEmptyToUndefined,
        z
          .string()
          .min(8, req.t("validation.civil_id_min", { count: 8 }))
          .max(20, req.t("validation.civil_id_max", { count: 20 }))
          .regex(/^[A-Za-z0-9]+$/, req.t("validation.civil_id_format"))
          .optional()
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
        })
      ),
      documentImage: z.preprocess(
        preprocessEmptyToUndefined,
        visitorDocumentUpdateSchema(req, req.t("validation.document_image_required")).optional()
      ),
      hasVehicle: z.preprocess(
        preprocessBooleanOptional,
        z.boolean({ required_error: req.t("validation.hasVehicle_required") })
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
          .min(2, req.t("validation.notes_min"))
          .max(255, req.t("validation.notes_max"))
      ),
      passportNumber: z.preprocess(
        preprocessEmptyToUndefined,
        z
          .string()
          .min(7, req.t("validation.passport_number_min", { count: 7 }))
          .max(10, req.t("validation.passport_number_max", { count: 10 }))
          .regex(/^[A-Za-z0-9]+$/, req.t("validation.passport_number_format"))
          .optional()
      ),
    })
    .superRefine((data, ctx) => {
      validateVehiclesWhenRequired(req, data, ctx, true);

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
          path: ["passportNumber"],
          message: req.t("validation.passport_number_required"),
        });
      }
    });

export const visitorScanValidator = (req: Request) =>
  z.object({
    visitorId: z
      .string({
        required_error: req.t("visitor.visitor_id_invalid"),
      })
      .min(1, req.t("visitor.visitor_id_invalid")),
    location: z
      .string({
        required_error: req.t("validation.location_required"),
      })
      .min(2, req.t("validation.location_min"))
      .max(100, req.t("validation.location_max")),
  });

export default {
  visitorValidator,
  visitorUpdateValidator,
  visitorScanValidator,
};
