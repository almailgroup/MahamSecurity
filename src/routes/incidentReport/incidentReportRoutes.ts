import { Router } from "express";
import apiRouteHandler from "../../utils/handler/routehandler";
import { RouteProps } from "../../utils/interface/common";
import JwtAuth from "../../middlewares/jwtAuth";
import { UserType } from "../../utils/enum";
import { validation } from "../../utils/validations/validateRequest";
import incidentReportController from "../../controllers/incidentReport/incidentReportController";

const incidentReportRoutesArray: RouteProps[] = [
    {
        method: "post",
        path: "/add-incident-report",
        handler: incidentReportController.createIncidentReport,
        validation: validation("incidentReportValidator"),
        middleware: [JwtAuth([UserType.GUARD])],
    },
    {
        method: "get",
        path: "/get-incident-report",
        handler: incidentReportController.getIncidentReport,
        middleware: [
            JwtAuth([UserType.GUARD, UserType.SITES, UserType.COMPANY, UserType.SUPERVISOR]),
        ],
    },
    {
        method: "get",
        path: "/get-incident-report-details",
        handler: incidentReportController.getIncidentReportDetails,
        middleware: [
            JwtAuth([UserType.GUARD, UserType.SITES, UserType.COMPANY, UserType.SUPERVISOR]),
        ],
    },
    {
        method: "put",
        path: "/update-incident-report",
        handler: incidentReportController.updateIncidentReport,
        validation: validation("updateIncidentReportValidator"),
        middleware: [JwtAuth([UserType.GUARD])],
    },
    {
        method: "put",
        path: "/update-incident-report-site-response",
        handler: incidentReportController.updateIncidentReportSiteResponse,
        validation: validation("updateIncidentReportSiteResponseValidator"),
        middleware: [JwtAuth([UserType.SITES])],
    },
    {
        method: "put",
        path: "/update-incident-report-company-response",
        handler: incidentReportController.updateIncidentReportCompanyResponse,
        validation: validation("updateIncidentReportCompanyResponseValidator"),
        middleware: [JwtAuth([UserType.COMPANY, UserType.SUPERVISOR])],
    },
    {
        method: "delete",
        path: "/delete-incident-report",
        handler: incidentReportController.deleteIncidentReport,
        middleware: [
            JwtAuth([UserType.GUARD, UserType.SITES, UserType.COMPANY, UserType.SUPERVISOR]),
        ],
    },
];

const router = Router();
export default apiRouteHandler(incidentReportRoutesArray, router, false);
