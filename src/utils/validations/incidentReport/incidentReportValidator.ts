import { z } from "zod";
import { Request } from "express";
import { IncidentReportAction } from "../../enum";

const incidentReportActionValues = [
    IncidentReportAction.OPEN,
    IncidentReportAction.UNDER_INVESTIGATION,
    IncidentReportAction.CLOSE,
];

const incidentReportValidator = (req: Request) =>
    z.object({
        siteId: z
            .string({
                required_error: req.t("incidentReport.site_id_required"),
                invalid_type_error: req.t("incidentReport.site_id_string"),
            })
            .min(1, req.t("incidentReport.site_id_required")),
        subject: z
            .string({
                required_error: req.t("incidentReport.subject_required"),
                invalid_type_error: req.t("incidentReport.subject_string"),
            })
            .trim()
            .min(2, req.t("incidentReport.subject_min"))
            .max(100, req.t("incidentReport.subject_max")),
        description: z
            .string({
                required_error: req.t("incidentReport.description_required"),
                invalid_type_error: req.t("incidentReport.description_string"),
            })
            .trim()
            .min(5, req.t("incidentReport.description_min"))
            .max(1000, req.t("incidentReport.description_max")),
        latitude: z
            .preprocess(
                (val) => (val === "" || val === null || val === undefined ? undefined : Number(val)),
                z
                    .number({
                        invalid_type_error: req.t("incidentReport.latitude_invalid"),
                    })
                    .min(-90, req.t("incidentReport.latitude_invalid"))
                    .max(90, req.t("incidentReport.latitude_invalid"))
            )
            .optional(),
        longitude: z
            .preprocess(
                (val) => (val === "" || val === null || val === undefined ? undefined : Number(val)),
                z
                    .number({
                        invalid_type_error: req.t("incidentReport.longitude_invalid"),
                    })
                    .min(-180, req.t("incidentReport.longitude_invalid"))
                    .max(180, req.t("incidentReport.longitude_invalid"))
            )
            .optional(),
    });

const updateIncidentReportValidator = (req: Request) =>
    z.object({
        incidentReportId: z
            .string({
                required_error: req.t("incidentReport.incident_report_id_required"),
                invalid_type_error: req.t("incidentReport.incident_report_id_string"),
            })
            .min(1, req.t("incidentReport.incident_report_id_required")),
        subject: z
            .string({
                invalid_type_error: req.t("incidentReport.subject_string"),
            })
            .trim()
            .min(2, req.t("incidentReport.subject_min"))
            .max(100, req.t("incidentReport.subject_max"))
            .optional(),
        description: z
            .string({
                invalid_type_error: req.t("incidentReport.description_string"),
            })
            .trim()
            .min(5, req.t("incidentReport.description_min"))
            .max(1000, req.t("incidentReport.description_max"))
            .optional(),
        latitude: z
            .preprocess(
                (val) => (val === "" || val === null || val === undefined ? undefined : Number(val)),
                z
                    .number({
                        invalid_type_error: req.t("incidentReport.latitude_invalid"),
                    })
                    .min(-90, req.t("incidentReport.latitude_invalid"))
                    .max(90, req.t("incidentReport.latitude_invalid"))
            )
            .optional(),
        longitude: z
            .preprocess(
                (val) => (val === "" || val === null || val === undefined ? undefined : Number(val)),
                z
                    .number({
                        invalid_type_error: req.t("incidentReport.longitude_invalid"),
                    })
                    .min(-180, req.t("incidentReport.longitude_invalid"))
                    .max(180, req.t("incidentReport.longitude_invalid"))
            )
            .optional(),
    });

const updateIncidentReportSiteResponseValidator = (req: Request) =>
    z.object({
        incidentReportId: z
            .string({
                required_error: req.t("incidentReport.incident_report_id_required"),
                invalid_type_error: req.t("incidentReport.incident_report_id_string"),
            })
            .min(1, req.t("incidentReport.incident_report_id_required")),
        action: z.preprocess(
            (val) => (val === "" ? undefined : Number(val)),
            z
                .number({
                    required_error: req.t("incidentReport.action_required"),
                    invalid_type_error: req.t("incidentReport.action_invalid"),
                })
                .int(req.t("incidentReport.action_invalid"))
                .refine((val) => incidentReportActionValues.includes(val), {
                    message: req.t("incidentReport.action_invalid"),
                })
        ),
        response: z
            .string({
                invalid_type_error: req.t("incidentReport.response_string"),
            })
            .trim()
            .min(2, req.t("incidentReport.response_min"))
            .max(1000, req.t("incidentReport.response_max"))
            .optional(),
    });

const updateIncidentReportCompanyResponseValidator = (req: Request) =>
    z.object({
        incidentReportId: z
            .string({
                required_error: req.t("incidentReport.incident_report_id_required"),
                invalid_type_error: req.t("incidentReport.incident_report_id_string"),
            })
            .min(1, req.t("incidentReport.incident_report_id_required")),
        action: z.preprocess(
            (val) => (val === "" ? undefined : Number(val)),
            z
                .number({
                    required_error: req.t("incidentReport.action_required"),
                    invalid_type_error: req.t("incidentReport.action_invalid"),
                })
                .int(req.t("incidentReport.action_invalid"))
                .refine((val) => incidentReportActionValues.includes(val), {
                    message: req.t("incidentReport.action_invalid"),
                })
        ),
        response: z
            .string({
                invalid_type_error: req.t("incidentReport.response_string"),
            })
            .trim()
            .min(2, req.t("incidentReport.response_min"))
            .max(1000, req.t("incidentReport.response_max"))
            .optional(),
    });

export default {
    incidentReportValidator,
    updateIncidentReportValidator,
    updateIncidentReportSiteResponseValidator,
    updateIncidentReportCompanyResponseValidator,
};
