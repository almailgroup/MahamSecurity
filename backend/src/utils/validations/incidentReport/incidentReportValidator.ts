import { z } from "zod";
import { Request } from "express";
import { Types } from "mongoose";
import { IncidentActionStatus, IncidentAssignType } from "../../enum";
import { IncidentType } from "../../../models/incidentTypeModel";

const toOptionalString = (val: unknown) => {
  if (val == null) return "";
  return String(val);
};

const incidentDocumentValidator = z.object({
  name: z.preprocess(toOptionalString, z.string().optional().default("")),
  description: z.preprocess(toOptionalString, z.string().optional().default("")),
  type: z.preprocess(toOptionalString, z.string().optional().default("")),
  url: z.preprocess(toOptionalString, z.string().optional().default("")),
  fileUrl: z.preprocess(
    (val) => (val == null || val === "" ? undefined : String(val)),
    z.string().optional()
  ),
  size: z.union([z.string(), z.number()]).optional().nullable(),
  _id: z.any().optional(),
  fileType: z.any().optional(),
  path: z.any().optional(),
  thumbnail: z.any().optional(),
});

const incidentTypeIdSchema = (req: Request, required: boolean) => {
  const base = z
    .string({
      required_error: req.t("incident.type_required") || "Incident type is required",
      invalid_type_error: req.t("incident.type_invalid") || "Invalid incident type",
    })
    .trim()
    .refine((value) => Types.ObjectId.isValid(value), {
      message: req.t("incident.type_invalid") || "Invalid incident type",
    })
    .superRefine(async (value, ctx) => {
      const exists = await IncidentType.exists({
        _id: value,
        isActive: 1,
      });
      if (!exists) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: req.t("incident.type_not_found") || "Incident type not found or inactive",
        });
      }
    });

  if (required) {
    return base;
  }

  return z.preprocess(
    (val) => (val === "" || val === null || val === undefined ? undefined : val),
    base.optional()
  );
};

const addIncidentReportValidator = (req: Request) =>
  z.object({
    subject: z
      .string({
        required_error: req.t("validation.subject_required") || "Subject is required",
      })
      .trim()
      .min(2, { message: req.t("validation.subject_min_length") || "Subject is too short" })
      .max(200, { message: req.t("validation.subject_max_length") || "Subject is too long" }),
    description: z
      .string({
        required_error: req.t("validation.message_required") || "Description is required",
      })
      .trim()
      .min(5, { message: req.t("validation.description_min_length") || "Description is too short" }),
    incidentTypeId: incidentTypeIdSchema(req, true),
    incidentDate: z
      .string()
      .refine((value) => !Number.isNaN(Date.parse(value)), {
        message: "Invalid date and time",
      })
      .optional(),
    document: z.array(incidentDocumentValidator).optional().nullable(),
    address: z.object({
      fullAddress: z.string({
        required_error: "Full address is required",
      }).optional(),
      country: z.string({
        required_error: "Country is required",
      }).optional(),
    }).optional(),
  });

const updateIncidentReportValidator = (req: Request) =>
  z.object({
    incidentReportId: z.string({
      required_error: "Incident Report ID is required",
    }).min(1),
    siteId: z.string().min(1).optional(),
    siteManagementId: z.string().min(1).optional(),
    siteSupervisorId: z.string().min(1).optional(),
    companyId: z.string().min(1).optional(),
    guardId: z.union([z.string(), z.null()]).optional(),
    subject: z
      .string()
      .trim()
      .min(2, { message: req.t("validation.subject_min_length") || "Subject is too short" })
      .max(200, { message: req.t("validation.subject_max_length") || "Subject is too long" })
      .optional(),
    description: z
      .string()
      .trim()
      .min(5, { message: req.t("validation.description_min_length") || "Description is too short" })
      .optional(),
    incidentTypeId: incidentTypeIdSchema(req, false),
    incidentDate: z
      .string()
      .refine((value) => !Number.isNaN(Date.parse(value)), {
        message: "Invalid date and time",
      })
      .optional(),
    document: z.array(incidentDocumentValidator).optional().nullable(),
    address: z.object({
      fullAddress: z.string({
        required_error: "Full address is required",
      }).optional(),
      country: z.string({
        required_error: "Country is required",
      }).optional(),
    }).optional(),
  });

const companyIncidentActionValidator = (req: Request) =>
  z.nativeEnum(IncidentActionStatus, {
    required_error: req.t("incident.Action_required") || "Action is required",
    invalid_type_error: req.t("incident.Action_invalid") || "Invalid action",
  });

const addCompanyIncidentResponseValidator = (req: Request) =>
  z.object({
    incidentReportId: z.string({
      required_error: req.t("incident.Incident_report_id_required") || "Incident Report ID is required",
    }).min(1),
    action: companyIncidentActionValidator(req),
    response: z
      .string({
        required_error: req.t("incident.Response_required") || "Response is required",
      })
      .trim()
      .min(2, { message: req.t("incident.Response_min_length") || "Response is too short" }),
    document: z.array(incidentDocumentValidator).optional().nullable(),
  });

const updateCompanyIncidentResponseValidator = (req: Request) =>
  z
    .object({
      incidentReportId: z.string({
        required_error: req.t("incident.Incident_report_id_required") || "Incident Report ID is required",
      }).min(1),
      action: companyIncidentActionValidator(req).optional(),
      response: z
        .string()
        .trim()
        .min(2, { message: req.t("incident.Response_min_length") || "Response is too short" })
        .optional(),
      document: z.array(incidentDocumentValidator).optional().nullable(),
    })
    .superRefine((data, ctx) => {
      if (data.action === undefined && data.response === undefined && data.document === undefined) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: [],
          message: req.t("incident.At_least_one_field_required") || "At least one field is required to update",
        });
      }
    });

const addSiteIncidentResponseValidator = addCompanyIncidentResponseValidator;
const updateSiteIncidentResponseValidator = updateCompanyIncidentResponseValidator;

const assignIncidentReportValidator = (req: Request) =>
  z.object({
    incidentReportId: z.string({
      required_error: req.t("incident.Incident_report_id_required") || "Incident Report ID is required",
    }).min(1),
    assignToUserId: z.string().optional(),
    assignToUserIds: z.array(z.string()).optional(),
    assignToRoleId: z.string().optional(),
    roleCode: z.string().optional(),
    assignTo: z.string().optional(),
    assignType: z.number().optional(),
    assignToSiteManagementId: z.string().optional(),
    assignmentNotes: z.string().trim().optional().nullable(),
  }).superRefine((data, ctx) => {
    if (data.assignType === IncidentAssignType.SITE_MANAGEMENT) {
      return;
    }
    const hasUserId = Boolean(data.assignToUserId || (data.assignToUserIds && data.assignToUserIds.length > 0));
    const hasRole = Boolean(data.assignToRoleId?.trim() || data.roleCode?.trim());
    if (!hasUserId && !hasRole) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["assignToRoleId"],
        message: req.t("incident.Assign_to_role_required") || "Assignee role is required",
      });
    }
  });

export default {
  addIncidentReportValidator,
  updateIncidentReportValidator,
  addCompanyIncidentResponseValidator,
  updateCompanyIncidentResponseValidator,
  addSiteIncidentResponseValidator,
  updateSiteIncidentResponseValidator,
  assignIncidentReportValidator,
};

