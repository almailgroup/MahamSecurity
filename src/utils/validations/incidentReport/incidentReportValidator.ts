import { z } from "zod";
import { Request } from "express";
import { IncidentActionStatus } from "../../enum";

const incidentDocumentValidator = z.object({
  name: z.string({ required_error: "Document name is required" }),
  description: z.string().optional().default(""),
  type: z.string({ required_error: "Document type is required" }),
  url: z.string({ required_error: "Document URL is required" }),
});

const addIncidentReportValidator = (req: Request) =>
  z.object({
    siteId: z.string({
      required_error: req.t("validation.siteId_required") || "Site ID is required",
    }).min(1),
    companyId: z.string({
      required_error: req.t("validation.companyId_required") || "Company ID is required",
    }).min(1),
    guardId: z.string().min(1).optional(),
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
      }),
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
    guardId: z.string().min(1).optional(),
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
      fullAddress: z.string().optional(),
      country: z.string().optional(),
      latitude: z.string().optional(),
      longitude: z.string().optional(),
    }).optional(),
  });

const companyIncidentActionValidator = (req: Request) =>
  z.nativeEnum(IncidentActionStatus, {
    required_error: req.t("incident.Action_required") || "Action is required",
    invalid_type_error: req.t("incident.Action_invalid") || "Invalid action",
  }).refine((val) => val !== IncidentActionStatus.PENDING, {
    message: req.t("incident.Action_cannot_be_pending") || "Action cannot be pending",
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
  z.object({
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
  }).refine(
    (data) => data.action !== undefined || data.response !== undefined || data.document !== undefined,
    {
      message: req.t("incident.At_least_one_field_required") || "At least one field is required to update",
    }
  );

const addSiteIncidentResponseValidator = addCompanyIncidentResponseValidator;
const updateSiteIncidentResponseValidator = updateCompanyIncidentResponseValidator;

export default {
  addIncidentReportValidator,
  updateIncidentReportValidator,
  addCompanyIncidentResponseValidator,
  updateCompanyIncidentResponseValidator,
  addSiteIncidentResponseValidator,
  updateSiteIncidentResponseValidator,
};
