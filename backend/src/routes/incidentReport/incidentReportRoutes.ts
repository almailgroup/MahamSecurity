import { Router } from "express";
import apiRouteHandler from "../../utils/handler/routehandler";
import { RouteProps } from "../../utils/interface/common";
import JwtAuth from "../../middlewares/jwtAuth";
import { UserType } from "../../utils/enum";
import { validation } from "../../utils/validations/validateRequest";
import incidentReportController from "../../controllers/incidentReport/incidentReportController";
import { checkUserPermissionMiddleware } from "../../middlewares/userPermission";

const incidentReportActors = [
    UserType.COMPANY,
    UserType.COMPANY_ROLE,
    UserType.SITE_MANAGEMENT,
    UserType.SITE_SUPERVISOR,
    UserType.GUARD,
] as const;

const incidentReportRoutesArray: RouteProps[] = [
    {
        method: "post",
        path: "/add-incident-report",
        handler: incidentReportController.createIncidentReport,
        validation: validation("addIncidentReportValidator"),
        middleware: [
            JwtAuth([UserType.SITE_MANAGEMENT,
                UserType.SITE_SUPERVISOR,
                UserType.GUARD])
        ],
    },
    {
        method: "put",
        path: "/update-incident-report",
        handler: incidentReportController.updateIncidentReport,
        validation: validation("updateIncidentReportValidator"),
        middleware: [
            JwtAuth([UserType.SITE_MANAGEMENT,
                UserType.SITE_SUPERVISOR,
                UserType.GUARD])
        ],
    },
    {
        method: "delete",
        path: "/delete-incident-report",
        handler: incidentReportController.deleteIncidentReport,
        middleware: [
            JwtAuth([UserType.SITE_MANAGEMENT,
                UserType.SITE_SUPERVISOR,
                UserType.GUARD])
        ],
    },
    {
        method: "get",
        path: "/list-incident-reports",
        handler: incidentReportController.listIncidentReports,
        middleware: [
            JwtAuth([...incidentReportActors]),
            checkUserPermissionMiddleware({
                [UserType.COMPANY_ROLE]: ["incident_report_list"],
            }),
        ],
    },
    {
        method: "get",
        path: "/get-incident-report-details",
        handler: incidentReportController.getIncidentReportDetails,
        middleware: [
            JwtAuth([...incidentReportActors]),
            checkUserPermissionMiddleware({
                [UserType.COMPANY_ROLE]: ["incident_report_list"],
            }),
        ],
    },
    {
        method: "get",
        path: "/export-incident-reports",
        handler: incidentReportController.exportIncidentReports,
        middleware: [
            JwtAuth([...incidentReportActors]),
            checkUserPermissionMiddleware({
                [UserType.COMPANY_ROLE]: ["incident_report_list"],
            }),
        ],
    },
    {
        method: "post",
        path: "/add-company-incident-response",
        handler: incidentReportController.addCompanyIncidentResponse,
        validation: validation("addCompanyIncidentResponseValidator"),
        middleware: [
            // Site Management allowed when company assigned the incident to them (controller enforces)
            JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITE_MANAGEMENT]),
            checkUserPermissionMiddleware({
                [UserType.COMPANY_ROLE]: ["incident_report_add_edit_responce"],
            }),
        ],
    },
    {
        method: "put",
        path: "/update-company-incident-response",
        handler: incidentReportController.updateCompanyIncidentResponse,
        validation: validation("updateCompanyIncidentResponseValidator"),
        middleware: [
            // Site Management allowed when company assigned the incident to them (controller enforces)
            JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITE_MANAGEMENT]),
            checkUserPermissionMiddleware({
                [UserType.COMPANY_ROLE]: ["incident_report_add_edit_responce"],
            }),
        ],
    },
    {
        method: "post",
        path: "/add-site-incident-response",
        handler: incidentReportController.addSiteIncidentResponse,
        validation: validation("addSiteIncidentResponseValidator"),
        middleware: [
            JwtAuth([UserType.SITE_SUPERVISOR, UserType.SITE_MANAGEMENT])
        ],
    },
    {
        method: "put",
        path: "/update-site-incident-response",
        handler: incidentReportController.updateSiteIncidentResponse,
        validation: validation("updateSiteIncidentResponseValidator"),
        middleware: [
            JwtAuth([UserType.SITE_SUPERVISOR, UserType.SITE_MANAGEMENT])
        ],
    },
    {
        method: "post",
        path: "/assign-incident-report",
        handler: incidentReportController.assignIncidentReport,
        validation: validation("assignIncidentReportValidator"),
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
            checkUserPermissionMiddleware({
                [UserType.COMPANY_ROLE]: ["incident_report_assign"],
            }),
        ],
    },
    {
        method: "get",
        path: "/incident-assignment-history",
        handler: incidentReportController.getIncidentAssignmentHistory,
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITE_MANAGEMENT, UserType.SITE_SUPERVISOR]),
            checkUserPermissionMiddleware({
                [UserType.COMPANY_ROLE]: ["incident_report_history"],
            }),
        ],
    },
];

const router = Router();
export default apiRouteHandler(incidentReportRoutesArray, router, false);
