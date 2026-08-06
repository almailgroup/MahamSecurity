import { z } from "zod";
import { Request } from "express";
import { IncidentActionStatus } from "../../enum";

const incidentDocumentValidator = z.object({
  name: z.string().optional().default(""),
  description: z.string().optional().default(""),
  type: z.string().optional().default(""),
  url: z.string().optional().default(""),
});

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
    assignmentNotes: z.string().trim().optional().nullable(),
  }).superRefine((data, ctx) => {
    const hasUserId = Boolean(data.assignToUserId || (data.assignToUserIds && data.assignToUserIds.length > 0));
    if (!hasUserId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["assignToUserId"],
        message: req.t("incident.Assign_to_user_id_required") || "Assignee user ID is required",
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

